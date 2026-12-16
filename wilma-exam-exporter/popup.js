(function () {
  'use strict';

  const STORAGE_KEY = 'latestWilmaData';
  const LANG_STORAGE_KEY = 'wilmaLang';

  const state = {
    lang: 'fi',
    allRows: [],
    meta: {},
    activeTab: 'detail', // 'detail' | 'stats' | 'chart'
    subjectFilter: '',
    gradedOnly: false,
    keyword: '',
    sortField: 'date',
    sortDir: 'desc',
    isTabMode: false,
    chartSelectedSubjects: new Set(),
    chartFullScale: false,
    emptyStateTitleKey: null,
    emptyStateDescKey: null,
    emptyStateVars: null,
    keepalive: Object.assign({}, window.WilmaKeepalive.DEFAULT_STATE)
  };

  const dom = {};

  function tr(key, vars) {
    return window.WilmaI18n.t(state.lang, key, vars);
  }

  function cacheDom() {
    dom.brandTitle = document.getElementById('brand-title');
    dom.metaSubtitle = document.getElementById('meta-subtitle');
    dom.langSelect = document.getElementById('lang-select');
    dom.btnRescrape = document.getElementById('btn-rescrape');
    dom.labelImportHtml = document.getElementById('label-import-html');
    dom.inputHtmlFile = document.getElementById('input-html-file');
    dom.inputHtmlEmpty = document.getElementById('input-html-empty');
    dom.btnOpenTab = document.getElementById('btn-open-tab');
    dom.btnRetryEmpty = document.getElementById('btn-retry-empty');
    dom.labelImportLocalHtml = document.getElementById('label-import-local-html');

    dom.emptyState = document.getElementById('empty-state');
    dom.emptyBadge = document.getElementById('empty-badge');
    dom.emptyTitle = document.getElementById('empty-title');
    dom.emptyDesc = document.getElementById('empty-desc');
    dom.mainContent = document.getElementById('main-content');
    dom.footerBar = document.getElementById('footer-bar');

    dom.kpiCountLabel = document.getElementById('kpi-count-label');
    dom.kpiCount = document.getElementById('kpi-count');
    dom.kpiCountNote = document.getElementById('kpi-count-note');
    dom.kpiAvgLabel = document.getElementById('kpi-avg-label');
    dom.kpiAvg = document.getElementById('kpi-avg');
    dom.kpiAvgNote = document.getElementById('kpi-avg-note');
    dom.kpiMinMaxLabel = document.getElementById('kpi-minmax-label');
    dom.kpiMinMax = document.getElementById('kpi-minmax');
    dom.kpiMinMaxNote = document.getElementById('kpi-minmax-note');
    dom.kpiSubjectsLabel = document.getElementById('kpi-subjects-label');
    dom.kpiSubjects = document.getElementById('kpi-subjects');
    dom.kpiSubjectsNote = document.getElementById('kpi-subjects-note');

    dom.tabDetail = document.getElementById('tab-detail');
    dom.tabStats = document.getElementById('tab-stats');
    dom.tabChart = document.getElementById('tab-chart');
    dom.filterBar = document.getElementById('filter-bar');
    dom.filterSubject = document.getElementById('filter-subject');
    dom.filterGradedOnly = document.getElementById('filter-graded-only');
    dom.labelGradedOnly = document.getElementById('label-graded-only');
    dom.filterKeyword = document.getElementById('filter-keyword');

    dom.thDate = document.getElementById('th-date');
    dom.thSubject = document.getElementById('th-subject');
    dom.thCourseCode = document.getElementById('th-course-code');
    dom.thExamName = document.getElementById('th-exam-name');
    dom.thGrade = document.getElementById('th-grade');
    dom.thTeacher = document.getElementById('th-teacher');
    dom.thComment = document.getElementById('th-comment');
    dom.thDetails = document.getElementById('th-details');

    dom.thStatsSubject = document.getElementById('th-stats-subject');
    dom.thStatsTotal = document.getElementById('th-stats-total');
    dom.thStatsGraded = document.getElementById('th-stats-graded');
    dom.thStatsAvg = document.getElementById('th-stats-avg');
    dom.thStatsMinMax = document.getElementById('th-stats-minmax');
    dom.thStatsPoints = document.getElementById('th-stats-points');
    dom.thStatsPct = document.getElementById('th-stats-pct');
    dom.thStatsVerbal = document.getElementById('th-stats-verbal');

    dom.panelDetail = document.getElementById('panel-detail');
    dom.panelStats = document.getElementById('panel-stats');
    dom.panelChart = document.getElementById('panel-chart');
    dom.detailTbody = document.getElementById('detail-tbody');
    dom.statsTbody = document.getElementById('stats-tbody');

    dom.chartSubjectsTitle = document.getElementById('chart-subjects-title');
    dom.btnChartSelectAll = document.getElementById('btn-chart-select-all');
    dom.btnChartClearAll = document.getElementById('btn-chart-clear-all');
    dom.chartFullScale = document.getElementById('chart-full-scale');
    dom.labelChartFullScale = document.getElementById('label-chart-full-scale');
    dom.chartSubjectList = document.getElementById('chart-subject-list');
    dom.chartCanvas = document.getElementById('chart-canvas');
    dom.chartEmpty = document.getElementById('chart-empty');
    dom.chartTooltip = document.getElementById('chart-tooltip');

    dom.footerStatus = document.getElementById('footer-status');
    dom.btnCopy = document.getElementById('btn-copy');
    dom.btnCsv = document.getElementById('btn-csv');
    dom.btnXlsx = document.getElementById('btn-xlsx');
    dom.kaDot = document.getElementById('ka-dot');
    dom.kaStatus = document.getElementById('ka-status');
    dom.kaTime = document.getElementById('ka-time');
    dom.kaHosts = document.getElementById('ka-hosts');
    dom.btnKaPing = document.getElementById('btn-ka-ping');
    dom.kaToggle = document.getElementById('ka-toggle');
    dom.kaToggleLabel = document.getElementById('ka-toggle-label');
    dom.toast = document.getElementById('toast');
  }

  function applyStaticTranslations() {
    document.documentElement.lang = state.lang;
    document.title = tr('pageTitle');
    dom.brandTitle.textContent = tr('appTitle');
    dom.langSelect.setAttribute('aria-label', tr('langAria'));
    dom.btnRescrape.textContent = state.isTabMode ? tr('refresh') : tr('rescrape');
    dom.labelImportHtml.textContent = tr('importHtml');
    dom.btnOpenTab.textContent = tr('openTab');

    dom.emptyBadge.textContent = tr('emptyBadge');
    dom.btnRetryEmpty.textContent = tr('retryScrape');
    dom.labelImportLocalHtml.textContent = tr('importLocalHtml');

    dom.kpiCountLabel.textContent = tr('kpiTotalGraded');
    dom.kpiAvgLabel.textContent = tr('kpiAvgLabel');
    dom.kpiMinMaxLabel.textContent = tr('kpiMinMaxLabel');
    dom.kpiSubjectsLabel.textContent = tr('kpiSubjectsLabel');

    dom.tabDetail.textContent = tr('tabDetail');
    dom.tabStats.textContent = tr('tabStats');
    dom.tabChart.textContent = tr('tabChart');
    dom.labelGradedOnly.textContent = tr('gradedOnly');
    dom.filterKeyword.placeholder = tr('searchPlaceholder');

    dom.thDate.textContent = tr('colDate');
    dom.thSubject.textContent = tr('colSubject');
    dom.thCourseCode.textContent = tr('colCourseCode');
    dom.thExamName.textContent = tr('colExamName');
    dom.thGrade.textContent = tr('colGrade');
    dom.thTeacher.textContent = tr('colTeacher');
    dom.thComment.textContent = tr('colComment');
    dom.thDetails.textContent = tr('colDetails');

    dom.thStatsSubject.textContent = tr('colSubject');
    dom.thStatsTotal.textContent = tr('colTotalCount');
    dom.thStatsGraded.textContent = tr('colGradedCount');
    dom.thStatsAvg.textContent = tr('colAvg410');
    dom.thStatsMinMax.textContent = tr('colMinMax');
    dom.thStatsPoints.textContent = tr('colPointsCount');
    dom.thStatsPct.textContent = tr('colPointsPct');
    dom.thStatsVerbal.textContent = tr('colVerbalCount');

    dom.chartSubjectsTitle.textContent = tr('chartSubjectsTitle');
    dom.btnChartSelectAll.textContent = tr('selectAll');
    dom.btnChartClearAll.textContent = tr('clearAll');
    dom.labelChartFullScale.textContent = tr('fullScale410');

    dom.btnCopy.textContent = tr('btnCopy');
    dom.btnCsv.textContent = tr('btnCsv');
    dom.btnXlsx.textContent = tr('btnXlsx');

    dom.btnKaPing.textContent = tr('kaPingNow');
    dom.kaToggleLabel.textContent = tr('kaToggleLabel');
    renderKeepaliveBar();
  }

  function formatPingTime(isoStr) {
    if (!isoStr) return '';
    const d = new Date(isoStr);
    if (Number.isNaN(d.getTime())) return '';
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`;
  }

  function renderKeepaliveBar() {
    if (!dom.kaDot) return;
    const ka = window.WilmaKeepalive.normalizeState(state.keepalive);
    const list = window.WilmaKeepalive.sortInstances(ka.instances);
    dom.kaToggle.checked = Boolean(ka.enabled);

    const countSuffix = list.length > 1 ? ` (${list.length})` : '';
    dom.kaDot.className = 'ka-dot';
    if (!ka.enabled) {
      dom.kaDot.classList.add('dot-off');
      dom.kaStatus.textContent = `${tr('kaStatusOff')}${countSuffix}`;
    } else if (ka.status === 'ok') {
      dom.kaDot.classList.add('dot-ok');
      dom.kaStatus.textContent = `${tr('kaStatusRunning')}${countSuffix}`;
    } else if (ka.status === 'expired') {
      dom.kaDot.classList.add('dot-expired');
      dom.kaStatus.textContent = `${tr('kaStatusExpired')}${countSuffix}`;
    } else if (ka.status === 'error') {
      dom.kaDot.classList.add('dot-warn');
      dom.kaStatus.textContent = `${tr('kaStatusError')}${countSuffix}`;
    } else {
      dom.kaDot.classList.add('dot-off');
      dom.kaStatus.textContent = tr('kaStatusWaiting');
    }

    const timeStr = formatPingTime(ka.lastPingAt);
    dom.kaTime.textContent = timeStr ? tr('kaLastPing', { time: timeStr }) : tr('kaNeverPinged');

    dom.kaHosts.textContent = '';
    if (list.length > 0) {
      for (let i = 0; i < list.length; i += 1) {
        const inst = list[i];
        let hostname = inst.origin;
        try {
          hostname = new URL(inst.origin).hostname;
        } catch (_err) {
          // keep origin
        }

        const chip = document.createElement('span');
        chip.className = 'ka-host-chip';
        const instTime = formatPingTime(inst.lastPingAt);
        const instStatusLabel = !ka.enabled
          ? tr('kaStatusOff')
          : inst.status === 'ok'
            ? tr('kaStatusRunning')
            : inst.status === 'expired'
              ? tr('kaStatusExpired')
              : tr('kaStatusError');
        chip.title = instTime ? `${hostname} · ${instStatusLabel} (${instTime})` : `${hostname} · ${instStatusLabel}`;

        const cDot = document.createElement('span');
        cDot.className = 'ka-chip-dot ';
        cDot.className += !ka.enabled
          ? 'dot-off'
          : inst.status === 'ok'
            ? 'dot-ok'
            : inst.status === 'expired'
              ? 'dot-expired'
              : 'dot-warn';

        const cName = document.createElement('span');
        cName.textContent = hostname;

        const cRemove = document.createElement('button');
        cRemove.type = 'button';
        cRemove.className = 'ka-chip-remove';
        cRemove.textContent = '×';
        cRemove.title = tr('kaRemoveInstance');
        cRemove.addEventListener('click', () => {
          if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
            chrome.runtime.sendMessage({ type: 'KEEPALIVE_REMOVE_INSTANCE', origin: inst.origin }, (resp) => {
              if (chrome.runtime.lastError) return;
              if (resp && resp.state) {
                state.keepalive = window.WilmaKeepalive.normalizeState(resp.state);
                renderKeepaliveBar();
              }
            });
          }
        });

        chip.appendChild(cDot);
        chip.appendChild(cName);
        chip.appendChild(cRemove);
        dom.kaHosts.appendChild(chip);
      }
      dom.kaHosts.classList.remove('hidden');
    } else {
      dom.kaHosts.classList.add('hidden');
    }
  }

  function loadKeepaliveState() {
    if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
      chrome.runtime.sendMessage({ type: 'KEEPALIVE_GET_STATE' }, (resp) => {
        if (chrome.runtime.lastError) return;
        if (resp && resp.state) {
          state.keepalive = window.WilmaKeepalive.normalizeState(resp.state);
          renderKeepaliveBar();
        }
      });
    }
  }

  let toastTimer = null;
  function showToast(msg) {
    dom.toast.textContent = msg;
    dom.toast.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      dom.toast.classList.add('hidden');
    }, 2400);
  }

  function showEmptyState(titleKey, descKey, vars) {
    state.emptyStateTitleKey = titleKey || 'noTableTitle';
    state.emptyStateDescKey = descKey || 'noTableDesc';
    state.emptyStateVars = vars || null;
    dom.emptyTitle.textContent = tr(state.emptyStateTitleKey, state.emptyStateVars);
    dom.emptyDesc.textContent = tr(state.emptyStateDescKey, state.emptyStateVars);
    dom.emptyState.classList.remove('hidden');
    dom.mainContent.classList.add('hidden');
    dom.footerBar.classList.add('hidden');
    dom.metaSubtitle.textContent = tr('notLoaded');
  }

  function showMainContent() {
    state.emptyStateTitleKey = null;
    state.emptyStateDescKey = null;
    state.emptyStateVars = null;
    dom.emptyState.classList.add('hidden');
    dom.mainContent.classList.remove('hidden');
    dom.footerBar.classList.remove('hidden');
  }

  function formatNumber(val, digits) {
    if (typeof val !== 'number' || !Number.isFinite(val)) return '-';
    return val.toFixed(digits == null ? 2 : digits);
  }

  function getFilteredRows() {
    const kw = state.keyword.trim().toLowerCase();
    return state.allRows.filter((row) => {
      if (state.subjectFilter && row.subject !== state.subjectFilter) return false;
      if (state.gradedOnly && !row.hasGrade) return false;
      if (kw) {
        const hay = [
          row.dateRaw,
          row.dateISO,
          row.subject,
          row.courseCode,
          row.examName,
          row.gradeRaw,
          row.teacher,
          row.comment,
          row.details
        ].join(' ').toLowerCase();
        if (!hay.includes(kw)) return false;
      }
      return true;
    });
  }

  function getSortedRows(rows) {
    const dir = state.sortDir === 'asc' ? 1 : -1;
    const field = state.sortField;
    return rows.slice().sort((a, b) => {
      let cmp = 0;
      if (field === 'date') {
        cmp = (a.dateTimestamp || 0) - (b.dateTimestamp || 0);
      } else if (field === 'grade') {
        cmp = (a.gradeSortKey || -1) - (b.gradeSortKey || -1);
      } else {
        const va = String(a[field] || '');
        const vb = String(b[field] || '');
        cmp = va.localeCompare(vb, 'fi');
      }
      if (cmp !== 0) return cmp * dir;
      return (a.id - b.id) * dir;
    });
  }

  function gradePillClass(row) {
    if (row.gradeType === 'empty') return 'pill-gray';
    if (row.gradeType === 'points') return 'pill-indigo';
    if (row.gradeType === 'verbal') return 'pill-teal';
    if (typeof row.gradeNumeric === 'number') {
      if (row.gradeNumeric >= 9) return 'pill-emerald';
      if (row.gradeNumeric >= 7.5) return 'pill-blue';
      if (row.gradeNumeric >= 6) return 'pill-amber';
      return 'pill-red';
    }
    return 'pill-gray';
  }

  function populateSubjectOptions() {
    const prev = state.subjectFilter;
    const subjects = Array.from(new Set(state.allRows.map((r) => r.subject).filter(Boolean)))
      .sort((a, b) => a.localeCompare(b, 'fi'));

    dom.filterSubject.textContent = '';
    const allOpt = document.createElement('option');
    allOpt.value = '';
    allOpt.textContent = tr('allSubjects', { count: subjects.length });
    dom.filterSubject.appendChild(allOpt);

    for (let i = 0; i < subjects.length; i += 1) {
      const opt = document.createElement('option');
      opt.value = subjects[i];
      opt.textContent = subjects[i];
      dom.filterSubject.appendChild(opt);
    }

    if (prev && subjects.includes(prev)) {
      dom.filterSubject.value = prev;
    } else {
      state.subjectFilter = '';
      dom.filterSubject.value = '';
    }
  }

  function renderMetaSubtitle() {
    const meta = state.meta || {};
    const parts = [];
    if (meta.dateFirst || meta.dateLast) {
      parts.push(tr('dateRange', { first: meta.dateFirst || '?', last: meta.dateLast || '?' }));
    }
    if (meta.sourceType === 'file' && meta.fileName) {
      parts.push(tr('sourceFile', { name: meta.fileName }));
    } else if (meta.sourceType === 'page') {
      parts.push(tr('sourcePage'));
    }
    parts.push(tr('totalRecords', { count: state.allRows.length }));
    dom.metaSubtitle.textContent = parts.join(' · ');
  }

  function renderKpis(filteredRows) {
    const overall = window.WilmaParser.computeOverallStats(filteredRows);
    dom.kpiCount.textContent = `${overall.totalCount} / ${overall.gradedCount}`;
    dom.kpiCountNote.textContent = overall.ungradedCount > 0
      ? tr('kpiPendingCount', { count: overall.ungradedCount })
      : tr('kpiAllGraded');

    dom.kpiAvg.textContent = overall.average !== null ? formatNumber(overall.average, 2) : '-';
    dom.kpiAvgNote.textContent = overall.schoolCount > 0
      ? tr('kpiAvgNote', { count: overall.schoolCount })
      : tr('kpiNoSchoolGrades');

    if (overall.maxGrade !== null && overall.minGrade !== null) {
      dom.kpiMinMax.textContent = `${formatNumber(overall.maxGrade, 2)} / ${formatNumber(overall.minGrade, 2)}`;
    } else {
      dom.kpiMinMax.textContent = '-';
    }
    dom.kpiMinMaxNote.textContent = overall.pointsCount > 0
      ? tr('kpiPointsNote', { count: overall.pointsCount, pct: formatNumber(overall.pointsAvgPct, 1) })
      : tr('kpiVerbalNote', { count: overall.verbalCount });

    dom.kpiSubjects.textContent = String(overall.subjectCount || 0);
    dom.kpiSubjectsNote.textContent = state.subjectFilter
      ? tr('kpiFilteredSubject', { subject: state.subjectFilter })
      : tr('kpiCurrentView');
  }

  function renderSortIndicators() {
    const headers = document.querySelectorAll('.data-table thead th.sortable');
    headers.forEach((th) => {
      const indicator = th.querySelector('.sort-indicator');
      if (!indicator) return;
      if (th.dataset.sort === state.sortField) {
        indicator.textContent = state.sortDir === 'asc' ? '↑' : '↓';
      } else {
        indicator.textContent = '';
      }
    });
  }

  function renderDetailTable(sortedRows) {
    dom.detailTbody.textContent = '';

    if (sortedRows.length === 0) {
      const trEl = document.createElement('tr');
      trEl.className = 'empty-table-row';
      const td = document.createElement('td');
      td.colSpan = 8;
      td.textContent = tr('noMatchingRows');
      trEl.appendChild(td);
      dom.detailTbody.appendChild(trEl);
      return;
    }

    const frag = document.createDocumentFragment();
    for (let i = 0; i < sortedRows.length; i += 1) {
      const row = sortedRows[i];
      const trEl = document.createElement('tr');

      const tdDate = document.createElement('td');
      tdDate.className = 'col-date';
      tdDate.textContent = row.dateISO || row.dateRaw || '-';
      tdDate.title = row.dateRaw || '';
      trEl.appendChild(tdDate);

      const tdSubject = document.createElement('td');
      tdSubject.className = 'col-subject';
      tdSubject.textContent = row.subject || '-';
      trEl.appendChild(tdSubject);

      const tdCode = document.createElement('td');
      tdCode.className = 'col-code';
      tdCode.textContent = row.courseCode || '-';
      trEl.appendChild(tdCode);

      const tdExam = document.createElement('td');
      tdExam.className = 'col-exam';
      if (row.examName) {
        tdExam.textContent = row.examName;
      } else {
        const span = document.createElement('span');
        span.className = 'muted-placeholder';
        span.textContent = tr('unnamedExam');
        tdExam.appendChild(span);
      }
      trEl.appendChild(tdExam);

      const tdGrade = document.createElement('td');
      tdGrade.className = 'td-center';
      const pill = document.createElement('span');
      pill.className = `grade-pill ${gradePillClass(row)}`;
      pill.textContent = row.gradeRaw || tr('pendingGrade');
      if (row.gradeType === 'points' && row.pointsPct !== null) {
        pill.title = tr('pointsPctTooltip', { pct: row.pointsPct.toFixed(1) });
      } else if (row.gradeType === 'school' && row.gradeNumeric !== null) {
        pill.title = tr('numericTooltip', { val: row.gradeNumeric.toFixed(2) });
      }
      tdGrade.appendChild(pill);
      trEl.appendChild(tdGrade);

      const tdTeacher = document.createElement('td');
      tdTeacher.textContent = row.teacher || '-';
      if (row.teacherCodes) {
        tdTeacher.title = row.teacherCodes;
      }
      trEl.appendChild(tdTeacher);

      const tdComment = document.createElement('td');
      tdComment.textContent = row.comment || '';
      trEl.appendChild(tdComment);

      const tdDetails = document.createElement('td');
      tdDetails.className = 'details-cell';
      if (row.details) {
        const div = document.createElement('div');
        div.className = 'details-text';
        div.textContent = row.details;
        tdDetails.appendChild(div);

        if (row.details.length > 52 || row.details.includes('\n')) {
          const toggle = document.createElement('span');
          toggle.className = 'details-toggle';
          toggle.textContent = tr('expand');
          const toggleFn = () => {
            const expanded = div.classList.toggle('expanded');
            toggle.textContent = expanded ? tr('collapse') : tr('expand');
          };
          div.addEventListener('click', toggleFn);
          toggle.addEventListener('click', toggleFn);
          tdDetails.appendChild(toggle);
        }
      }
      trEl.appendChild(tdDetails);

      frag.appendChild(trEl);
    }

    dom.detailTbody.appendChild(frag);
  }

  function renderStatsTable(filteredRows) {
    dom.statsTbody.textContent = '';
    const stats = window.WilmaParser.computeSubjectStats(filteredRows);
    const overall = window.WilmaParser.computeOverallStats(filteredRows);

    if (stats.length === 0) {
      const trEl = document.createElement('tr');
      trEl.className = 'empty-table-row';
      const td = document.createElement('td');
      td.colSpan = 8;
      td.textContent = tr('noStatsData');
      trEl.appendChild(td);
      dom.statsTbody.appendChild(trEl);
      return;
    }

    const frag = document.createDocumentFragment();
    for (let i = 0; i < stats.length; i += 1) {
      const s = stats[i];
      const trEl = document.createElement('tr');

      const tdSubj = document.createElement('td');
      const btnSubj = document.createElement('button');
      btnSubj.type = 'button';
      btnSubj.className = 'subject-link';
      btnSubj.textContent = s.subject;
      btnSubj.title = tr('clickSubjectHint');
      btnSubj.addEventListener('click', () => {
        state.subjectFilter = s.subject;
        dom.filterSubject.value = s.subject;
        switchTab('detail');
        render();
      });
      tdSubj.appendChild(btnSubj);
      trEl.appendChild(tdSubj);

      const tdTotal = document.createElement('td');
      tdTotal.className = 'td-center';
      tdTotal.textContent = String(s.totalCount);
      trEl.appendChild(tdTotal);

      const tdGraded = document.createElement('td');
      tdGraded.className = 'td-center';
      tdGraded.textContent = String(s.gradedCount);
      trEl.appendChild(tdGraded);

      const tdAvg = document.createElement('td');
      if (s.average !== null) {
        const wrap = document.createElement('div');
        wrap.className = 'avg-cell';
        const valSpan = document.createElement('strong');
        valSpan.textContent = s.average.toFixed(2);
        const track = document.createElement('div');
        track.className = 'avg-bar-track';
        const fill = document.createElement('div');
        fill.className = 'avg-bar-fill';
        const pct = Math.max(0, Math.min(100, ((s.average - 4) / 6.25) * 100));
        fill.style.width = `${pct.toFixed(1)}%`;
        track.appendChild(fill);
        wrap.appendChild(valSpan);
        wrap.appendChild(track);
        tdAvg.appendChild(wrap);
      } else {
        tdAvg.textContent = '-';
      }
      trEl.appendChild(tdAvg);

      const tdMinMax = document.createElement('td');
      tdMinMax.className = 'td-center';
      tdMinMax.textContent = s.maxGrade !== null && s.minGrade !== null
        ? `${s.maxGrade.toFixed(2)} / ${s.minGrade.toFixed(2)}`
        : '-';
      trEl.appendChild(tdMinMax);

      const tdPtsCount = document.createElement('td');
      tdPtsCount.className = 'td-center';
      tdPtsCount.textContent = String(s.pointsCount);
      trEl.appendChild(tdPtsCount);

      const tdPtsPct = document.createElement('td');
      tdPtsPct.className = 'td-center';
      tdPtsPct.textContent = s.pointsAvgPct !== null ? `${s.pointsAvgPct.toFixed(1)}%` : '-';
      trEl.appendChild(tdPtsPct);

      const tdVerbal = document.createElement('td');
      tdVerbal.className = 'td-center';
      tdVerbal.textContent = String(s.verbalCount);
      trEl.appendChild(tdVerbal);

      frag.appendChild(trEl);
    }

    const sumTr = document.createElement('tr');
    sumTr.className = 'summary-row';
    const summaryCells = [
      tr('overallRowLabel'),
      String(overall.totalCount),
      String(overall.gradedCount),
      overall.average !== null ? overall.average.toFixed(2) : '-',
      overall.maxGrade !== null && overall.minGrade !== null ? `${overall.maxGrade.toFixed(2)} / ${overall.minGrade.toFixed(2)}` : '-',
      String(overall.pointsCount),
      overall.pointsAvgPct !== null ? `${overall.pointsAvgPct.toFixed(1)}%` : '-',
      String(overall.verbalCount)
    ];
    for (let i = 0; i < summaryCells.length; i += 1) {
      const td = document.createElement('td');
      if (i !== 0 && i !== 3) td.className = 'td-center';
      td.textContent = summaryCells[i];
      sumTr.appendChild(td);
    }
    frag.appendChild(sumTr);

    dom.statsTbody.appendChild(frag);
  }

  function renderChartSidebar() {
    dom.chartSubjectList.textContent = '';
    const { subjectList, schoolCountBySubject, colorMap } = window.WilmaChart.getSubjectGradeCounts(state.allRows);

    const frag = document.createDocumentFragment();
    for (let i = 0; i < subjectList.length; i += 1) {
      const subj = subjectList[i];
      const count = schoolCountBySubject[subj] || 0;
      const color = colorMap[subj];

      const item = document.createElement('label');
      item.className = count === 0 ? 'subject-check-item is-disabled' : 'subject-check-item';
      if (count === 0) {
        item.title = tr('chartNoPlottableHint');
      }

      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = state.chartSelectedSubjects.has(subj);
      cb.addEventListener('change', () => {
        if (cb.checked) {
          state.chartSelectedSubjects.add(subj);
        } else {
          state.chartSelectedSubjects.delete(subj);
        }
        renderChart();
        updateFooterStatus();
      });

      const swatch = document.createElement('span');
      swatch.className = 'subject-swatch';
      swatch.style.backgroundColor = color;

      const nameSpan = document.createElement('span');
      nameSpan.className = 'subject-check-name';
      nameSpan.textContent = subj;
      nameSpan.title = subj;

      const countSpan = document.createElement('span');
      countSpan.className = 'subject-check-count';
      countSpan.textContent = tr('chartPointCount', { count });

      item.appendChild(cb);
      item.appendChild(swatch);
      item.appendChild(nameSpan);
      item.appendChild(countSpan);
      frag.appendChild(item);
    }

    dom.chartSubjectList.appendChild(frag);
  }

  function renderChart() {
    const chartData = window.WilmaChart.prepareChartData(
      state.allRows,
      state.chartSelectedSubjects,
      { fullScale: state.chartFullScale }
    );

    if (state.chartSelectedSubjects.size === 0) {
      dom.chartCanvas.textContent = '';
      dom.chartTooltip.classList.add('hidden');
      dom.chartEmpty.textContent = tr('chartEmptyNoSelection');
      dom.chartEmpty.classList.remove('hidden');
      return chartData;
    }

    if (chartData.totalPoints === 0) {
      dom.chartCanvas.textContent = '';
      dom.chartTooltip.classList.add('hidden');
      dom.chartEmpty.textContent = tr('chartEmptyNoGrades');
      dom.chartEmpty.classList.remove('hidden');
      return chartData;
    }

    dom.chartEmpty.classList.add('hidden');
    window.WilmaChart.renderLineChart(dom.chartCanvas, dom.chartTooltip, chartData, {
      dateLabel: tr('chartTooltipDate'),
      gradeLabel: tr('chartTooltipGrade'),
      avgText: chartData.overallAvg !== null ? tr('chartAvgLine', { avg: chartData.overallAvg.toFixed(2) }) : ''
    });
    return chartData;
  }

  function updateFooterStatus() {
    const filtered = getFilteredRows();
    if (state.activeTab === 'detail') {
      dom.footerStatus.textContent = tr('footerDetailStatus', {
        shown: filtered.length,
        total: state.allRows.length
      });
    } else if (state.activeTab === 'stats') {
      const stats = window.WilmaParser.computeSubjectStats(filtered);
      dom.footerStatus.textContent = tr('footerStatsStatus', {
        subjects: stats.length,
        total: filtered.length
      });
    } else {
      const chartData = window.WilmaChart.prepareChartData(
        state.allRows,
        state.chartSelectedSubjects,
        { fullScale: state.chartFullScale }
      );
      dom.footerStatus.textContent = tr('footerChartStatus', {
        subjects: chartData.series.length,
        points: chartData.totalPoints
      });
    }
  }

  function render() {
    if (!state.allRows || state.allRows.length === 0) {
      return;
    }
    showMainContent();
    renderMetaSubtitle();
    populateSubjectOptions();

    const filtered = getFilteredRows();
    const sorted = getSortedRows(filtered);
    renderKpis(filtered);
    renderSortIndicators();
    renderDetailTable(sorted);
    renderStatsTable(filtered);
    renderChartSidebar();
    if (state.activeTab === 'chart') {
      renderChart();
    }
    updateFooterStatus();
  }

  function switchTab(tab) {
    state.activeTab = tab;
    const isDetail = tab === 'detail';
    const isStats = tab === 'stats';
    const isChart = tab === 'chart';

    dom.tabDetail.classList.toggle('active', isDetail);
    dom.tabDetail.setAttribute('aria-selected', String(isDetail));
    dom.tabStats.classList.toggle('active', isStats);
    dom.tabStats.setAttribute('aria-selected', String(isStats));
    dom.tabChart.classList.toggle('active', isChart);
    dom.tabChart.setAttribute('aria-selected', String(isChart));

    dom.panelDetail.classList.toggle('hidden', !isDetail);
    dom.panelStats.classList.toggle('hidden', !isStats);
    dom.panelChart.classList.toggle('hidden', !isChart);
    dom.filterBar.classList.toggle('hidden', !isDetail);

    if (isChart && state.allRows.length > 0) {
      renderChart();
    }
    updateFooterStatus();
  }

  function saveToStorage(payload) {
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      chrome.storage.local.set({ [STORAGE_KEY]: payload });
    }
  }

  function saveLang(lang) {
    try {
      localStorage.setItem(LANG_STORAGE_KEY, lang);
    } catch (_e) {
      // ignore
    }
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      chrome.storage.local.set({ [LANG_STORAGE_KEY]: lang });
    }
  }

  function loadSavedLang(cb) {
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      chrome.storage.local.get(LANG_STORAGE_KEY, (data) => {
        const stored = data && data[LANG_STORAGE_KEY];
        if (stored) {
          cb(window.WilmaI18n.normalizeLang(stored));
          return;
        }
        try {
          cb(window.WilmaI18n.normalizeLang(localStorage.getItem(LANG_STORAGE_KEY)));
        } catch (_e) {
          cb(window.WilmaI18n.DEFAULT_LANG);
        }
      });
      return;
    }
    try {
      cb(window.WilmaI18n.normalizeLang(localStorage.getItem(LANG_STORAGE_KEY)));
    } catch (_e) {
      cb(window.WilmaI18n.DEFAULT_LANG);
    }
  }

  function loadPayload(payload) {
    state.allRows = Array.isArray(payload.rows) ? payload.rows : [];
    state.meta = payload.meta || {};
    if (state.allRows.length === 0) {
      showEmptyState('emptyTableTitle', 'emptyTableDesc');
      return;
    }

    const { subjectList, schoolCountBySubject } = window.WilmaChart.getSubjectGradeCounts(state.allRows);
    const defaultSelected = subjectList.filter((s) => (schoolCountBySubject[s] || 0) > 0);
    state.chartSelectedSubjects = new Set(defaultSelected.length > 0 ? defaultSelected : subjectList);

    render();
  }

  async function scrapeActiveTab() {
    if (typeof chrome === 'undefined' || !chrome.tabs || !chrome.scripting) {
      showEmptyState('noEnvTitle', 'noEnvDesc');
      return;
    }

    try {
      const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
      const activeTab = tabs && tabs[0];
      if (!activeTab || !activeTab.id) {
        showEmptyState('noTabTitle', 'noTabDesc');
        return;
      }

      const url = activeTab.url || '';
      if (/^(chrome|edge|about|devtools):/i.test(url)) {
        showEmptyState('restrictedTitle', 'restrictedDesc');
        return;
      }

      await chrome.scripting.executeScript({
        target: { tabId: activeTab.id },
        files: ['lib/parser.js']
      });

      const results = await chrome.scripting.executeScript({
        target: { tabId: activeTab.id },
        func: () => {
          if (!window.WilmaParser) {
            return { ok: false, errorCode: 'NO_DOC' };
          }
          return window.WilmaParser.extractFromDocument(document);
        }
      });

      const res = results && results[0] ? results[0].result : null;
      if (!res || !res.ok) {
        const descKey = res && res.errorCode === 'NO_DOC' ? 'noDocError' : 'noTableError';
        showEmptyState('noTableTitle', descKey);
        return;
      }

      res.meta = Object.assign({}, res.meta, { sourceType: 'page' });
      saveToStorage(res);
      loadPayload(res);

      if (window.WilmaKeepalive.extractWilmaOrigin(url) && chrome.runtime && chrome.runtime.sendMessage) {
        chrome.runtime.sendMessage({ type: 'KEEPALIVE_REGISTER_ORIGIN', url }, (resp) => {
          if (chrome.runtime.lastError) return;
          if (resp && resp.state) {
            state.keepalive = window.WilmaKeepalive.normalizeState(resp.state);
            renderKeepaliveBar();
          }
        });
      }
    } catch (err) {
      const msg = String(err && err.message ? err.message : err);
      if (msg.includes('Cannot access contents of the page') || msg.includes('file://')) {
        showEmptyState('filePermTitle', 'filePermDesc');
      } else {
        showEmptyState('scrapeFailTitle', 'scrapeFailDesc', { msg });
      }
    }
  }

  function handleHtmlFile(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const html = String(reader.result || '');
        const parser = new DOMParser();
        const doc = parser.parseFromString(html, 'text/html');
        const res = window.WilmaParser.extractFromDocument(doc);
        if (!res || !res.ok) {
          showToast(tr('toastHtmlNoTable'));
          return;
        }
        res.meta = Object.assign({}, res.meta, { sourceType: 'file', fileName: file.name });
        saveToStorage(res);
        loadPayload(res);
        showToast(tr('toastImported', { name: file.name, count: res.rows.length }));
      } catch (err) {
        showToast(tr('toastParseFailed', { msg: err.message }));
      }
    };
    reader.readAsText(file, 'utf-8');
  }

  function getCurrentExportData() {
    const filtered = state.activeTab === 'chart'
      ? state.allRows.filter((r) => state.chartSelectedSubjects.has(r.subject))
      : getFilteredRows();
    const sorted = getSortedRows(filtered);
    const subjectStats = window.WilmaParser.computeSubjectStats(filtered);
    const overallStats = window.WilmaParser.computeOverallStats(filtered);
    const exportLabels = window.WilmaI18n.getExportLabels(state.lang);
    return { sorted, subjectStats, overallStats, exportLabels };
  }

  function handleExportXlsx() {
    const { sorted, subjectStats, overallStats, exportLabels } = getCurrentExportData();
    const bytes = window.WilmaXlsx.buildXlsxUint8Array({
      detailRows: sorted,
      subjectStats,
      overallStats,
      labels: exportLabels
    });
    const blob = new Blob([bytes], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    });
    const filename = window.WilmaExporter.buildFilename(state.meta, 'xlsx');
    window.WilmaExporter.triggerDownload(blob, filename);
    showToast(tr('toastExported', { filename }));
  }

  function handleExportCsv() {
    const { sorted, subjectStats, overallStats, exportLabels } = getCurrentExportData();
    const isStats = state.activeTab === 'stats';
    const headers = isStats ? exportLabels.statsHeaders : exportLabels.detailHeaders;
    const matrix = isStats
      ? window.WilmaExporter.statsToSummaryMatrix(subjectStats, overallStats, exportLabels.overallLabel)
      : window.WilmaExporter.rowsToDetailMatrix(sorted);
    const csv = window.WilmaExporter.buildCsv(headers, matrix);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const filename = window.WilmaExporter.buildFilename(state.meta, 'csv');
    window.WilmaExporter.triggerDownload(blob, filename);
    showToast(tr('toastExported', { filename }));
  }

  async function handleCopyTsv() {
    const { sorted, subjectStats, overallStats, exportLabels } = getCurrentExportData();
    const isStats = state.activeTab === 'stats';
    const headers = isStats ? exportLabels.statsHeaders : exportLabels.detailHeaders;
    const matrix = isStats
      ? window.WilmaExporter.statsToSummaryMatrix(subjectStats, overallStats, exportLabels.overallLabel)
      : window.WilmaExporter.rowsToDetailMatrix(sorted);
    const tsv = window.WilmaExporter.buildTsv(headers, matrix);

    try {
      await navigator.clipboard.writeText(tsv);
      showToast(tr('toastCopied'));
    } catch (_err) {
      showToast(tr('toastCopyFailed'));
    }
  }

  function bindEvents() {
    dom.langSelect.addEventListener('change', (e) => {
      state.lang = window.WilmaI18n.normalizeLang(e.target.value);
      saveLang(state.lang);
      applyStaticTranslations();
      if (state.allRows.length > 0) {
        render();
      } else if (state.emptyStateTitleKey) {
        showEmptyState(state.emptyStateTitleKey, state.emptyStateDescKey, state.emptyStateVars);
      }
    });

    dom.btnRescrape.addEventListener('click', () => {
      if (state.isTabMode && typeof chrome !== 'undefined' && chrome.storage) {
        chrome.storage.local.get(STORAGE_KEY, (data) => {
          if (data && data[STORAGE_KEY]) {
            loadPayload(data[STORAGE_KEY]);
            showToast(tr('toastRefreshed'));
          } else {
            scrapeActiveTab();
          }
        });
      } else {
        scrapeActiveTab();
      }
    });

    dom.btnRetryEmpty.addEventListener('click', scrapeActiveTab);

    dom.inputHtmlFile.addEventListener('change', (e) => {
      handleHtmlFile(e.target.files && e.target.files[0]);
      e.target.value = '';
    });
    dom.inputHtmlEmpty.addEventListener('change', (e) => {
      handleHtmlFile(e.target.files && e.target.files[0]);
      e.target.value = '';
    });

    dom.btnOpenTab.addEventListener('click', () => {
      if (typeof chrome !== 'undefined' && chrome.tabs && chrome.runtime) {
        chrome.tabs.create({ url: chrome.runtime.getURL('popup.html?mode=tab') });
      }
    });

    dom.tabDetail.addEventListener('click', () => {
      switchTab('detail');
    });
    dom.tabStats.addEventListener('click', () => {
      switchTab('stats');
    });
    dom.tabChart.addEventListener('click', () => {
      switchTab('chart');
    });

    dom.filterSubject.addEventListener('change', (e) => {
      state.subjectFilter = e.target.value;
      render();
    });
    dom.filterGradedOnly.addEventListener('change', (e) => {
      state.gradedOnly = e.target.checked;
      render();
    });
    dom.filterKeyword.addEventListener('input', (e) => {
      state.keyword = e.target.value;
      render();
    });

    dom.btnChartSelectAll.addEventListener('click', () => {
      const { subjectList, schoolCountBySubject } = window.WilmaChart.getSubjectGradeCounts(state.allRows);
      const selectable = subjectList.filter((s) => (schoolCountBySubject[s] || 0) > 0);
      state.chartSelectedSubjects = new Set(selectable.length > 0 ? selectable : subjectList);
      renderChartSidebar();
      renderChart();
      updateFooterStatus();
    });

    dom.btnChartClearAll.addEventListener('click', () => {
      state.chartSelectedSubjects = new Set();
      renderChartSidebar();
      renderChart();
      updateFooterStatus();
    });

    dom.chartFullScale.addEventListener('change', (e) => {
      state.chartFullScale = e.target.checked;
      renderChart();
    });

    document.querySelectorAll('.data-table thead th.sortable').forEach((th) => {
      th.addEventListener('click', () => {
        const field = th.dataset.sort;
        if (state.sortField === field) {
          state.sortDir = state.sortDir === 'asc' ? 'desc' : 'asc';
        } else {
          state.sortField = field;
          state.sortDir = field === 'date' || field === 'grade' ? 'desc' : 'asc';
        }
        render();
      });
    });

    window.addEventListener('resize', () => {
      if (state.activeTab === 'chart' && state.allRows.length > 0) {
        renderChart();
      }
    });

    dom.btnXlsx.addEventListener('click', handleExportXlsx);
    dom.btnCsv.addEventListener('click', handleExportCsv);
    dom.btnCopy.addEventListener('click', handleCopyTsv);

    dom.kaToggle.addEventListener('change', (e) => {
      const enabled = e.target.checked;
      if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
        chrome.runtime.sendMessage({ type: 'KEEPALIVE_SET_ENABLED', enabled }, (resp) => {
          if (chrome.runtime.lastError) return;
          if (resp && resp.state) {
            state.keepalive = window.WilmaKeepalive.normalizeState(resp.state);
            renderKeepaliveBar();
          }
        });
      }
    });

    dom.btnKaPing.addEventListener('click', () => {
      if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
        dom.btnKaPing.disabled = true;
        chrome.runtime.sendMessage({ type: 'KEEPALIVE_PING_NOW' }, (resp) => {
          dom.btnKaPing.disabled = false;
          if (chrome.runtime.lastError) return;
          if (resp && resp.state) {
            state.keepalive = window.WilmaKeepalive.normalizeState(resp.state);
            renderKeepaliveBar();
          }
        });
      }
    });

    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.onChanged) {
      chrome.storage.onChanged.addListener((changes, areaName) => {
        if (areaName === 'local' && changes[window.WilmaKeepalive.STATE_STORAGE_KEY]) {
          const nextVal = changes[window.WilmaKeepalive.STATE_STORAGE_KEY].newValue;
          state.keepalive = window.WilmaKeepalive.normalizeState(nextVal || {});
          renderKeepaliveBar();
        }
      });
    }
  }

  function init() {
    cacheDom();
    bindEvents();

    const params = new URLSearchParams(window.location.search);
    state.isTabMode = params.get('mode') === 'tab';
    if (state.isTabMode) {
      document.body.classList.add('tab-mode');
      dom.btnOpenTab.classList.add('hidden');
    }

    loadSavedLang((lang) => {
      state.lang = lang;
      dom.langSelect.value = lang;
      applyStaticTranslations();
      loadKeepaliveState();

      if (state.isTabMode) {
        if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
          chrome.storage.local.get(STORAGE_KEY, (data) => {
            if (data && data[STORAGE_KEY] && Array.isArray(data[STORAGE_KEY].rows)) {
              loadPayload(data[STORAGE_KEY]);
            } else {
              showEmptyState('noCacheTitle', 'noCacheDesc');
            }
          });
        } else {
          showEmptyState('noCacheTitle', 'noCacheDesc');
        }
        return;
      }

      scrapeActiveTab();
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
