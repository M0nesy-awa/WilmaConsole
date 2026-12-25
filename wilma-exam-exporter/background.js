importScripts('lib/keepalive.js');

(function () {
  'use strict';

  const {
    ALARM_NAME,
    STATE_STORAGE_KEY,
    clampPeriodMinutes,
    extractWilmaOrigin,
    isLoginUrl,
    classifyWilmaResponse,
    computeAggregateState,
    normalizeState
  } = self.WilmaKeepalive;

  async function getState() {
    const data = await chrome.storage.local.get(STATE_STORAGE_KEY);
    return normalizeState(data && data[STATE_STORAGE_KEY]);
  }

  async function persistInstances(enabled, instances, periodMinutes) {
    const next = computeAggregateState(enabled, instances, periodMinutes);
    await chrome.storage.local.set({ [STATE_STORAGE_KEY]: next });
    return next;
  }

  function applyBadge(state) {
    if (!state || !state.enabled || state.status === 'ok' || state.status === 'no_instance') {
      chrome.action.setBadgeText({ text: '' });
      return;
    }

    if (state.status === 'expired') {
      chrome.action.setBadgeText({ text: '!' });
      chrome.action.setBadgeBackgroundColor({ color: '#DC2626' });
      if (typeof chrome.action.setBadgeTextColor === 'function') {
        chrome.action.setBadgeTextColor({ color: '#FFFFFF' });
      }
      return;
    }

    if (state.status === 'error') {
      chrome.action.setBadgeText({ text: '!' });
      chrome.action.setBadgeBackgroundColor({ color: '#D97706' });
      if (typeof chrome.action.setBadgeTextColor === 'function') {
        chrome.action.setBadgeTextColor({ color: '#FFFFFF' });
      }
    }
  }

  async function syncAlarm(enabled, periodMinutes) {
    if (enabled) {
      const targetPeriod = clampPeriodMinutes(periodMinutes);
      const existing = await chrome.alarms.get(ALARM_NAME);
      if (!existing || existing.periodInMinutes !== targetPeriod) {
        await chrome.alarms.clear(ALARM_NAME);
        await chrome.alarms.create(ALARM_NAME, { periodInMinutes: targetPeriod });
      }
    } else {
      await chrome.alarms.clear(ALARM_NAME);
    }
  }

  /**
   * Discover all currently open, logged-in Wilma origins across all browser tabs.
   */
  async function discoverOpenWilmaOrigins() {
    const found = new Set();
    try {
      const tabs = await chrome.tabs.query({ url: 'https://*.inschool.fi/*' });
      if (Array.isArray(tabs)) {
        for (let i = 0; i < tabs.length; i += 1) {
          const tabUrl = tabs[i] && tabs[i].url;
          const origin = extractWilmaOrigin(tabUrl);
          if (origin && !isLoginUrl(tabUrl)) {
            found.add(origin);
          }
        }
      }
    } catch (_err) {
      // ignore tab query failures
    }
    return Array.from(found);
  }

  async function pingSingleOrigin(origin, prevEntry) {
    const nowIso = new Date().toISOString();
    try {
      const response = await fetch(`${origin}/`, {
        method: 'GET',
        credentials: 'include',
        redirect: 'follow',
        cache: 'no-store'
      });
      const bodyText = await response.text();
      const result = classifyWilmaResponse({
        status: response.status,
        url: response.url || `${origin}/`,
        redirected: Boolean(response.redirected),
        bodyText
      });

      if (result.loggedIn) {
        return {
          origin,
          status: 'ok',
          reason: 'ok',
          lastPingAt: nowIso,
          lastSuccessAt: nowIso
        };
      }
      return {
        origin,
        status: 'expired',
        reason: result.reason,
        lastPingAt: nowIso,
        lastSuccessAt: prevEntry && prevEntry.lastSuccessAt ? prevEntry.lastSuccessAt : null
      };
    } catch (_err) {
      return {
        origin,
        status: 'error',
        reason: 'network_error',
        lastPingAt: nowIso,
        lastSuccessAt: prevEntry && prevEntry.lastSuccessAt ? prevEntry.lastSuccessAt : null
      };
    }
  }

  /**
   * Ping all registered/open Wilma instances (or a specific targetOrigin if passed).
   */
  async function runKeepalivePing(trigger, targetOrigin) {
    const state = await getState();
    if (!state.enabled && trigger !== 'manual') {
      return state;
    }

    const instances = Object.assign({}, state.instances);
    const openOrigins = await discoverOpenWilmaOrigins();
    for (let i = 0; i < openOrigins.length; i += 1) {
      const o = openOrigins[i];
      if (!instances[o]) {
        instances[o] = {
          origin: o,
          status: 'ok',
          reason: 'discovered',
          lastPingAt: null,
          lastSuccessAt: null
        };
      }
    }

    if (targetOrigin) {
      const validTarget = extractWilmaOrigin(targetOrigin);
      if (validTarget && !instances[validTarget]) {
        instances[validTarget] = {
          origin: validTarget,
          status: 'ok',
          reason: 'registered',
          lastPingAt: null,
          lastSuccessAt: null
        };
      }
    }

    const originsToPing = targetOrigin
      ? [extractWilmaOrigin(targetOrigin)].filter(Boolean)
      : Object.keys(instances);

    if (originsToPing.length === 0) {
      const next = await persistInstances(state.enabled, instances, state.periodMinutes);
      applyBadge(next);
      return next;
    }

    const results = await Promise.all(
      originsToPing.map((origin) => pingSingleOrigin(origin, instances[origin]))
    );
    for (let i = 0; i < results.length; i += 1) {
      const r = results[i];
      instances[r.origin] = r;
    }

    const next = await persistInstances(state.enabled, instances, state.periodMinutes);
    applyBadge(next);
    return next;
  }

  async function registerTabUrlIfWilma(tabUrl) {
    const origin = extractWilmaOrigin(tabUrl);
    if (!origin || isLoginUrl(tabUrl)) return;

    const current = await getState();
    const existing = current.instances[origin];
    if (!existing || existing.status === 'expired' || existing.status === 'error') {
      await runKeepalivePing('tab_visit', origin);
    }
  }

  chrome.runtime.onInstalled.addListener(async () => {
    const state = await getState();
    await persistInstances(state.enabled, state.instances, state.periodMinutes);
    await syncAlarm(state.enabled, state.periodMinutes);
    applyBadge(state);
    if (state.enabled) {
      await runKeepalivePing('startup');
    }
  });

  chrome.runtime.onStartup.addListener(async () => {
    const state = await getState();
    await syncAlarm(state.enabled, state.periodMinutes);
    applyBadge(state);
    if (state.enabled) {
      await runKeepalivePing('startup');
    }
  });

  chrome.alarms.onAlarm.addListener((alarm) => {
    if (alarm && alarm.name === ALARM_NAME) {
      runKeepalivePing('alarm');
    }
  });

  chrome.tabs.onUpdated.addListener(async (_tabId, changeInfo, tab) => {
    if (!changeInfo || changeInfo.status !== 'complete' || !tab || !tab.url) {
      return;
    }
    await registerTabUrlIfWilma(tab.url);
  });

  chrome.tabs.onActivated.addListener(async (activeInfo) => {
    if (!activeInfo || !activeInfo.tabId) return;
    try {
      const tab = await chrome.tabs.get(activeInfo.tabId);
      if (tab && tab.url) {
        await registerTabUrlIfWilma(tab.url);
      }
    } catch (_err) {
      // ignore closed/inaccessible tabs
    }
  });

  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (!msg || !msg.type) return false;

    (async () => {
      if (msg.type === 'KEEPALIVE_GET_STATE') {
        const state = await getState();
        await syncAlarm(state.enabled, state.periodMinutes);
        // Merge any open Wilma tabs not yet tracked
        const openOrigins = await discoverOpenWilmaOrigins();
        const missing = openOrigins.filter((o) => !state.instances[o]);
        if (missing.length > 0 && state.enabled) {
          const next = await runKeepalivePing('popup_open');
          sendResponse({ ok: true, state: next });
          return;
        }
        applyBadge(state);
        sendResponse({ ok: true, state });
        return;
      }

      if (msg.type === 'KEEPALIVE_SET_ENABLED') {
        const enabled = Boolean(msg.enabled);
        const current = await getState();
        let next = await persistInstances(enabled, current.instances, current.periodMinutes);
        await syncAlarm(enabled, next.periodMinutes);
        if (!enabled) {
          applyBadge(next);
        } else {
          next = await runKeepalivePing('toggle_on');
        }
        sendResponse({ ok: true, state: next });
        return;
      }

      if (msg.type === 'KEEPALIVE_SET_INTERVAL') {
        const current = await getState();
        const periodMinutes = clampPeriodMinutes(msg.periodMinutes);
        const next = await persistInstances(current.enabled, current.instances, periodMinutes);
        await syncAlarm(next.enabled, next.periodMinutes);
        sendResponse({ ok: true, state: next });
        return;
      }

      if (msg.type === 'KEEPALIVE_PING_NOW') {
        const next = await runKeepalivePing('manual');
        sendResponse({ ok: true, state: next });
        return;
      }

      if (msg.type === 'KEEPALIVE_REGISTER_ORIGIN') {
        const origin = extractWilmaOrigin(msg.url);
        if (!origin) {
          const state = await getState();
          sendResponse({ ok: false, state });
          return;
        }
        if (!isLoginUrl(msg.url)) {
          const next = await runKeepalivePing('register_origin', origin);
          sendResponse({ ok: true, state: next });
        } else {
          const state = await getState();
          sendResponse({ ok: true, state });
        }
        return;
      }

      if (msg.type === 'KEEPALIVE_REMOVE_INSTANCE') {
        const origin = extractWilmaOrigin(msg.origin);
        const current = await getState();
        const instances = Object.assign({}, current.instances);
        if (origin && instances[origin]) {
          delete instances[origin];
        }
        const next = await persistInstances(current.enabled, instances, current.periodMinutes);
        applyBadge(next);
        sendResponse({ ok: true, state: next });
        return;
      }

      sendResponse({ ok: false });
    })();

    return true;
  });
})();
