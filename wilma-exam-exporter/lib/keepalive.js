(function (root) {
  'use strict';

  const ALARM_NAME = 'wilma-keepalive';
  const PERIOD_MINUTES = 10;
  const MIN_PERIOD_MINUTES = 1;
  const MAX_PERIOD_MINUTES = 60;
  const STATE_STORAGE_KEY = 'wilmaKeepaliveState';

  const DEFAULT_STATE = {
    enabled: true,
    periodMinutes: PERIOD_MINUTES,
    instances: {},
    status: 'no_instance', // 'ok' | 'expired' | 'error' | 'no_instance'
    reason: '',
    lastPingAt: null,
    lastSuccessAt: null
  };

  function clampPeriodMinutes(value) {
    const num = Number(value);
    if (!Number.isFinite(num) || num <= 0) {
      return PERIOD_MINUTES;
    }
    const rounded = Math.round(num);
    if (rounded < MIN_PERIOD_MINUTES) return MIN_PERIOD_MINUTES;
    if (rounded > MAX_PERIOD_MINUTES) return MAX_PERIOD_MINUTES;
    return rounded;
  }

  /**
   * Extract valid HTTPS *.inschool.fi origin, rejecting non-HTTPS or lookalike hosts.
   */
  function extractWilmaOrigin(urlStr) {
    if (!urlStr || typeof urlStr !== 'string') return '';
    try {
      const parsed = new URL(urlStr);
      if (parsed.protocol !== 'https:') return '';
      const host = String(parsed.hostname || '').toLowerCase();
      if (!/^(?:[a-z0-9-]+\.)+inschool\.fi$/i.test(host)) return '';
      return parsed.origin;
    } catch (_err) {
      return '';
    }
  }

  /**
   * Check whether a URL points to a login/auth/logout/expired endpoint or external host.
   */
  function isLoginUrl(urlStr) {
    if (!urlStr || typeof urlStr !== 'string') return false;
    try {
      const parsed = new URL(urlStr);
      if (!extractWilmaOrigin(urlStr)) return true;
      const path = String(parsed.pathname || '').toLowerCase();
      const search = String(parsed.search || '').toLowerCase();
      if (/\/(login|signin|auth|saml|sso|logout)\b/i.test(path)) return true;
      if (/(?:^|[?&])(login|expired|timeout|sessionexpired)\b/i.test(search)) return true;
      return false;
    } catch (_err) {
      return false;
    }
  }

  /**
   * Classify a Wilma keep-alive HTTP response into loggedIn vs expired/error.
   */
  function classifyWilmaResponse(input) {
    const res = input || {};
    const status = res.status;
    const url = res.url ? String(res.url) : '';
    const text = String(res.bodyText || '');

    if (status === 401 || status === 403) {
      return { loggedIn: false, reason: 'http_unauthorized' };
    }
    if (typeof status !== 'number' || status < 200 || status >= 400) {
      return { loggedIn: false, reason: 'http_error' };
    }

    if (url) {
      if (!extractWilmaOrigin(url)) {
        return { loggedIn: false, reason: 'redirected_external' };
      }
      if (isLoginUrl(url)) {
        return { loggedIn: false, reason: 'redirected_login' };
      }
    }

    // Check login form markers BEFORE logged-in markers (Wilma returns HTTP 200 for login page)
    if (
      /<form[^>]+action=["'][^"']*\/login\b/i.test(text) ||
      /<input[^>]+name=["'](Login|Password|SESSIONID)["']/i.test(text) ||
      /id=["']login-frontdoor["']/i.test(text)
    ) {
      return { loggedIn: false, reason: 'login_form_detected' };
    }

    if (
      /\/logout\b/i.test(text) ||
      /name=["']formkey["'][^>]*value=["'][^"']+:[^"']+/i.test(text) ||
      /href=["'][^"']*\/(exams|messages|schedule|overview)\b/i.test(text) ||
      /class=["'][^"']*\b(logout-btn|profile-link|nav-menu)\b/i.test(text)
    ) {
      return { loggedIn: true, reason: 'ok' };
    }

    return { loggedIn: false, reason: 'missing_logged_in_marker' };
  }

  function maxIso(a, b) {
    if (!a) return b || null;
    if (!b) return a;
    return Date.parse(a) >= Date.parse(b) ? a : b;
  }

  /**
   * Compute aggregate status and timestamps across all tracked Wilma instances.
   */
  function computeAggregateState(enabled, instancesMap, periodMinutes) {
    const period = clampPeriodMinutes(periodMinutes);
    const entries = Object.values(instancesMap || {});
    if (entries.length === 0) {
      return {
        enabled: Boolean(enabled),
        periodMinutes: period,
        instances: {},
        status: 'no_instance',
        reason: 'no_wilma_origin',
        lastPingAt: null,
        lastSuccessAt: null
      };
    }

    let status = 'ok';
    let reason = 'ok';
    let lastPingAt = null;
    let lastSuccessAt = null;

    for (let i = 0; i < entries.length; i += 1) {
      const item = entries[i];
      lastPingAt = maxIso(lastPingAt, item.lastPingAt);
      lastSuccessAt = maxIso(lastSuccessAt, item.lastSuccessAt);
      if (item.status === 'expired') {
        status = 'expired';
        reason = item.reason || 'expired';
      } else if (item.status === 'error' && status !== 'expired') {
        status = 'error';
        reason = item.reason || 'network_error';
      }
    }

    return {
      enabled: Boolean(enabled),
      periodMinutes: period,
      instances: instancesMap,
      status,
      reason,
      lastPingAt,
      lastSuccessAt
    };
  }

  /**
   * Normalize stored keep-alive state, migrating legacy single-origin state if present.
   */
  function normalizeState(raw) {
    const src = raw && typeof raw === 'object' ? raw : {};
    const enabled = src.enabled !== undefined ? Boolean(src.enabled) : true;
    const periodMinutes = clampPeriodMinutes(src.periodMinutes);
    const instances = {};

    if (src.instances && typeof src.instances === 'object') {
      const keys = Object.keys(src.instances);
      for (let i = 0; i < keys.length; i += 1) {
        const entry = src.instances[keys[i]];
        const origin = extractWilmaOrigin(entry && entry.origin ? entry.origin : keys[i]);
        if (!origin) continue;
        instances[origin] = {
          origin,
          status: entry && entry.status ? entry.status : 'ok',
          reason: entry && entry.reason ? String(entry.reason) : '',
          lastPingAt: entry && entry.lastPingAt ? entry.lastPingAt : null,
          lastSuccessAt: entry && entry.lastSuccessAt ? entry.lastSuccessAt : null
        };
      }
    }

    // Backward-compat migration from single lastWilmaOrigin
    const legacyOrigin = extractWilmaOrigin(src.lastWilmaOrigin);
    if (legacyOrigin && !instances[legacyOrigin]) {
      instances[legacyOrigin] = {
        origin: legacyOrigin,
        status: src.status && src.status !== 'no_instance' ? src.status : 'ok',
        reason: src.reason ? String(src.reason) : '',
        lastPingAt: src.lastPingAt || null,
        lastSuccessAt: src.lastSuccessAt || null
      };
    }

    return computeAggregateState(enabled, instances, periodMinutes);
  }

  function sortInstances(instancesMap) {
    return Object.values(instancesMap || {}).sort((a, b) =>
      String(a.origin || '').localeCompare(String(b.origin || ''), 'fi')
    );
  }

  const api = {
    ALARM_NAME,
    PERIOD_MINUTES,
    MIN_PERIOD_MINUTES,
    MAX_PERIOD_MINUTES,
    STATE_STORAGE_KEY,
    DEFAULT_STATE,
    clampPeriodMinutes,
    extractWilmaOrigin,
    isLoginUrl,
    classifyWilmaResponse,
    computeAggregateState,
    normalizeState,
    sortInstances
  };

  root.WilmaKeepalive = api;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
