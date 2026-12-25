(function () {
  'use strict';

  const STORAGE_KEY = 'latestWilmaData';
  const LANG_STORAGE_KEY = 'wilmaLang';

  const state = {
    lang: 'fi',
    activeView: 'home', // 'home' | 'exams' | 'keepalive' | 'opinnot'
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
    keepalive: Object.assign({}, window.WilmaKeepalive.DEFAULT_STATE),
    checkin: { lastCheckInDate: null, streak: 0 },
    customBanner: null,
    // Opinnot & Yhteishaku independent state
    opinnotSubjects: [],
    opinnotMeta: {},
    opinnotActiveTab: 'yh', // 'yh' | 'subjects' | 'chart'
    opinnotOverrides: {}, // { [subjectId]: number } for What-if simulation
    opinnotWeights: {}, // { [subjectId]: number }
    opinnotPreset: 'luma', // 'luma' | 'lang' | 'lukuaine' | 'all' | 'custom'
    opinnotCustomIncluded: new Set(),
    opinnotBonusGrad: true,
    opinnotBonusFirstChoice: true,
    opinnotChartSelected: new Set(),
    opinnotChartFullScale: false,
    opinnotEmptyTitleKey: null,
    opinnotEmptyDescKey: null
  };

  const dom = {};

  function tr(key, vars) {
    return window.WilmaI18n.t(state.lang, key, vars);
  }

  function cacheDom() {
    // Topbar
    dom.topbarHome = document.getElementById('topbar-home');
    dom.topbarSub = document.getElementById('topbar-sub');
    dom.brandTitle = document.getElementById('brand-title');
    dom.btnBackHome = document.getElementById('btn-back-home');
    dom.subpageTitle = document.getElementById('subpage-title');
    dom.examTopbarActions = document.getElementById('exam-topbar-actions');
    dom.opinnotTopbarActions = document.getElementById('opinnot-topbar-actions');
    dom.btnOpinnotRescrape = document.getElementById('btn-opinnot-rescrape');
    dom.labelOpinnotImportHtml = document.getElementById('label-opinnot-import-html');
    dom.inputOpinnotHtmlFile = document.getElementById('input-opinnot-html-file');
    dom.langSelect = document.getElementById('lang-select');
    dom.btnRescrape = document.getElementById('btn-rescrape');
    dom.labelImportHtml = document.getElementById('label-import-html');
    dom.inputHtmlFile = document.getElementById('input-html-file');
    dom.btnOpenTab = document.getElementById('btn-open-tab');

    // Views
    dom.viewHome = document.getElementById('view-home');
    dom.viewExams = document.getElementById('view-exams');
    dom.viewKeepalive = document.getElementById('view-keepalive');
    dom.viewOpinnot = document.getElementById('view-opinnot');

    // Home Banner & Check-in
    dom.bannerDefault = document.getElementById('banner-default');
    dom.bannerDefaultCaption = document.getElementById('banner-default-caption');
    dom.bannerImg = document.getElementById('banner-img');
    dom.labelBannerChange = document.getElementById('label-banner-change');
    dom.inputBannerFile = document.getElementById('input-banner-file');
    dom.btnBannerReset = document.getElementById('btn-banner-reset');

    dom.checkinDate = document.getElementById('checkin-date');
    dom.checkinStreak = document.getElementById('checkin-streak');
    dom.checkinBefore = document.getElementById('checkin-before');
    dom.checkinPrompt = document.getElementById('checkin-prompt');
    dom.btnCheckin = document.getElementById('btn-checkin');
    dom.checkinAfter = document.getElementById('checkin-after');
    dom.fortuneLevel = document.getElementById('fortune-level');
    dom.checkinDoneTag = document.getElementById('checkin-done-tag');
    dom.fortuneGoodTag = document.getElementById('fortune-good-tag');
    dom.fortuneGoodText = document.getElementById('fortune-good-text');
    dom.fortuneAvoidTag = document.getElementById('fortune-avoid-tag');
    dom.fortuneAvoidText = document.getElementById('fortune-avoid-text');

    // Home Bento Cards
    dom.cardExams = document.getElementById('card-exams');
    dom.cardExamsTitle = document.getElementById('card-exams-title');
    dom.cardExamsMetric = document.getElementById('card-exams-metric');
    dom.cardExamsSub = document.getElementById('card-exams-sub');

    dom.cardKeepalive = document.getElementById('card-keepalive');
    dom.cardKaTitle = document.getElementById('card-ka-title');
    dom.cardKaPill = document.getElementById('card-ka-pill');
    dom.cardKaDot = document.getElementById('card-ka-dot');
    dom.cardKaBadge = document.getElementById('card-ka-badge');
    dom.cardKaMetric = document.getElementById('card-ka-metric');
    dom.cardKaSub = document.getElementById('card-ka-sub');

    dom.cardOpinnot = document.getElementById('card-opinnot');
    dom.cardOpinnotTitle = document.getElementById('card-opinnot-title');
    dom.cardOpinnotMetric = document.getElementById('card-opinnot-metric');
    dom.cardOpinnotSub = document.getElementById('card-opinnot-sub');

    // Exams Sub-page
    dom.examMetaBar = document.getElementById('exam-meta-bar');
    dom.metaSubtitle = document.getElementById('meta-subtitle');
    dom.emptyState = document.getElementById('empty-state');
    dom.emptyBadge = document.getElementById('empty-badge');
    dom.emptyTitle = document.getElementById('empty-title');
    dom.emptyDesc = document.getElementById('empty-desc');
    dom.btnRetryEmpty = document.getElementById('btn-retry-empty');
    dom.labelImportLocalHtml = document.getElementById('label-import-local-html');
    dom.inputHtmlEmpty = document.getElementById('input-html-empty');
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

    // Keep-Alive Sub-page
    dom.kaPageDot = document.getElementById('ka-page-dot');
    dom.kaPageControlTitle = document.getElementById('ka-page-control-title');
    dom.kaPageStatus = document.getElementById('ka-page-status');
    dom.kaPageDesc = document.getElementById('ka-page-desc');
    dom.kaPageTime = document.getElementById('ka-page-time');
    dom.btnKaPing = document.getElementById('btn-ka-ping');
    dom.kaToggle = document.getElementById('ka-toggle');
    dom.kaToggleLabel = document.getElementById('ka-toggle-label');
    dom.kaInstancesTitle = document.getElementById('ka-instances-title');
    dom.kaInstancesCount = document.getElementById('ka-instances-count');
    dom.kaInstancesList = document.getElementById('ka-instances-list');
    dom.kaInstancesEmpty = document.getElementById('ka-instances-empty');
    dom.kaIntervalTitle = document.getElementById('ka-interval-title');
    dom.kaIntervalDesc = document.getElementById('ka-interval-desc');
    dom.kaIntervalCustomLabel = document.getElementById('ka-interval-custom-label');
    dom.kaIntervalInput = document.getElementById('ka-interval-input');
    dom.kaIntervalUnit = document.getElementById('ka-interval-unit');
    dom.btnKaIntervalSave = document.getElementById('btn-ka-interval-save');
    dom.kaPresetGroup = document.getElementById('ka-preset-group');

    // Opinnot Sub-page
    dom.opinnotEmptyState = document.getElementById('opinnot-empty-state');
    dom.opinnotEmptyBadge = document.getElementById('opinnot-empty-badge');
    dom.opinnotEmptyTitle = document.getElementById('opinnot-empty-title');
    dom.opinnotEmptyDesc = document.getElementById('opinnot-empty-desc');
    dom.btnOpinnotRetry = document.getElementById('btn-opinnot-retry');
    dom.labelOpinnotImportLocal = document.getElementById('label-opinnot-import-local');
    dom.inputOpinnotHtmlEmpty = document.getElementById('input-opinnot-html-empty');
    dom.opinnotContent = document.getElementById('opinnot-content');
    dom.opinnotSimBar = document.getElementById('opinnot-sim-bar');
    dom.opinnotSimText = document.getElementById('opinnot-sim-text');
    dom.btnOpinnotSimReset = document.getElementById('btn-opinnot-sim-reset');

    dom.opinnotTabYh = document.getElementById('opinnot-tab-yh');
    dom.opinnotTabSubjects = document.getElementById('opinnot-tab-subjects');
    dom.opinnotTabChart = document.getElementById('opinnot-tab-chart');
    dom.opinnotPanelYh = document.getElementById('opinnot-panel-yh');
    dom.opinnotPanelSubjects = document.getElementById('opinnot-panel-subjects');
    dom.opinnotPanelChart = document.getElementById('opinnot-panel-chart');

    dom.yhLukuTitle = document.getElementById('yh-luku-title');
    dom.yhLukuVal = document.getElementById('yh-luku-val');
    dom.yhLukuSub = document.getElementById('yh-luku-sub');
    dom.yhAllTitle = document.getElementById('yh-all-title');
    dom.yhAllVal = document.getElementById('yh-all-val');
    dom.yhAllSub = document.getElementById('yh-all-sub');
    dom.yhTaitoTitle = document.getElementById('yh-taito-title');
    dom.yhTaitoVal = document.getElementById('yh-taito-val');
    dom.yhTaitoSub = document.getElementById('yh-taito-sub');
    dom.yhAmmTitle = document.getElementById('yh-amm-title');
    dom.yhAmmVal = document.getElementById('yh-amm-val');
    dom.yhAmmSub = document.getElementById('yh-amm-sub');
    dom.yhBonusGrad = document.getElementById('yh-bonus-grad');
    dom.labelYhBonusGrad = document.getElementById('label-yh-bonus-grad');
    dom.yhBonusFirst = document.getElementById('yh-bonus-first');
    dom.labelYhBonusFirst = document.getElementById('label-yh-bonus-first');

    dom.yhPresetTitle = document.getElementById('yh-preset-title');
    dom.yhWeightHint = document.getElementById('yh-weight-hint');
    dom.yhWeightedVal = document.getElementById('yh-weighted-val');
    dom.yhWeightedMeta = document.getElementById('yh-weighted-meta');
    dom.yhBtnLuma = document.getElementById('yh-btn-luma');
    dom.yhBtnLang = document.getElementById('yh-btn-lang');
    dom.yhBtnLukuaine = document.getElementById('yh-btn-lukuaine');
    dom.yhBtnAll = document.getElementById('yh-btn-all');
    dom.yhBtnCustom = document.getElementById('yh-btn-custom');
    dom.yhWeightChips = document.getElementById('yh-weight-chips');

    dom.thOpSubject = document.getElementById('th-op-subject');
    dom.thOpCategory = document.getElementById('th-op-category');
    dom.thOpCourses = document.getElementById('th-op-courses');
    dom.thOpGrade = document.getElementById('th-op-grade');
    dom.thOpWeight = document.getElementById('th-op-weight');
    dom.opinnotSubjectsTbody = document.getElementById('opinnot-subjects-tbody');

    dom.opChartSubjectsTitle = document.getElementById('op-chart-subjects-title');
    dom.btnOpChartAll = document.getElementById('btn-op-chart-all');
    dom.btnOpChartLuku = document.getElementById('btn-op-chart-luku');
    dom.btnOpChartTaito = document.getElementById('btn-op-chart-taito');
    dom.btnOpChartClear = document.getElementById('btn-op-chart-clear');
    dom.opChartFullScale = document.getElementById('op-chart-full-scale');
    dom.labelOpChartFullScale = document.getElementById('label-op-chart-full-scale');
    dom.opChartSubjectList = document.getElementById('op-chart-subject-list');
    dom.opChartCanvas = document.getElementById('op-chart-canvas');
    dom.opChartEmpty = document.getElementById('op-chart-empty');
    dom.opChartTooltip = document.getElementById('op-chart-tooltip');

    dom.toast = document.getElementById('toast');
  }

  function applyStaticTranslations() {
    document.documentElement.lang = state.lang;
    document.title = tr('pageTitle');
    dom.brandTitle.textContent = tr('appTitle');
    dom.btnBackHome.textContent = tr('backHome');
    dom.langSelect.setAttribute('aria-label', tr('langAria'));
    dom.btnRescrape.textContent = state.isTabMode ? tr('refresh') : tr('rescrape');
    dom.labelImportHtml.textContent = tr('importHtml');
    dom.btnOpenTab.textContent = tr('openTab');

    // Home Banner & Check-in
    dom.bannerDefaultCaption.textContent = tr('bannerDefaultCaption');
    dom.labelBannerChange.textContent = tr('bannerChange');
    dom.btnBannerReset.textContent = tr('bannerReset');
    dom.checkinPrompt.textContent = tr('checkinPrompt');
    dom.btnCheckin.textContent = tr('checkinBtn');
    dom.checkinDoneTag.textContent = tr('checkinDone');
    dom.fortuneGoodTag.textContent = tr('fortuneGoodTag');
    dom.fortuneAvoidTag.textContent = tr('fortuneAvoidTag');

    // Home Bento Cards
    dom.cardExamsTitle.textContent = tr('cardExamsTitle');
    dom.cardKaTitle.textContent = tr('cardKaTitle');
    dom.cardOpinnotTitle.textContent = tr('cardOpinnotTitle');

    dom.btnOpinnotRescrape.textContent = state.isTabMode ? tr('refresh') : tr('rescrape');
    dom.labelOpinnotImportHtml.textContent = tr('importHtml');

    // Sub-page title
    updateSubpageTitle();

    // Exams Sub-page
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

    // Keep-Alive Sub-page
    const kaMin = window.WilmaKeepalive.clampPeriodMinutes(state.keepalive && state.keepalive.periodMinutes);
    dom.kaPageControlTitle.textContent = tr('kaPageControlTitle');
    dom.kaPageDesc.textContent = tr('kaPageControlDesc', { min: kaMin });
    dom.btnKaPing.textContent = tr('kaPingNow');
    dom.kaToggleLabel.textContent = tr('kaToggleLabel', { min: kaMin });
    dom.kaInstancesTitle.textContent = tr('kaPageInstancesTitle');
    dom.kaInstancesEmpty.textContent = tr('kaPageInstancesEmpty');
    dom.kaIntervalTitle.textContent = tr('kaIntervalTitle');
    dom.kaIntervalDesc.textContent = tr('kaIntervalDesc');
    dom.kaIntervalCustomLabel.textContent = tr('kaIntervalCustom');
    dom.kaIntervalUnit.textContent = tr('kaIntervalUnit');
    dom.btnKaIntervalSave.textContent = tr('kaIntervalSave');

    // Opinnot Sub-page
    dom.opinnotEmptyBadge.textContent = tr('opinnotBadge');
    dom.btnOpinnotRetry.textContent = tr('retryScrape');
    dom.labelOpinnotImportLocal.textContent = tr('importLocalHtml');
    dom.btnOpinnotSimReset.textContent = tr('simResetBtn');
    dom.opinnotTabYh.textContent = tr('opinnotTabYhteishaku');
    dom.opinnotTabSubjects.textContent = tr('opinnotTabSubjects');
    dom.opinnotTabChart.textContent = tr('opinnotTabChart');

    dom.yhLukuTitle.textContent = tr('yhLukuaineTitle');
    dom.yhAllTitle.textContent = tr('yhAllTitle');
    dom.yhTaitoTitle.textContent = tr('yhTaitoTitle');
    dom.yhAmmTitle.textContent = tr('yhAmmatillinenTitle');
    dom.labelYhBonusGrad.textContent = tr('yhBonusGrad');
    dom.labelYhBonusFirst.textContent = tr('yhBonusFirstChoice');
    dom.yhPresetTitle.textContent = tr('yhPresetSectionTitle');
    dom.yhWeightHint.textContent = tr('yhWeightHint');
    dom.yhBtnLuma.textContent = tr('yhPresetLuma');
    dom.yhBtnLang.textContent = tr('yhPresetLang');
    dom.yhBtnLukuaine.textContent = tr('yhPresetLukuaine');
    dom.yhBtnAll.textContent = tr('yhPresetAll');
    dom.yhBtnCustom.textContent = tr('yhPresetCustom');

    dom.thOpSubject.textContent = tr('simColSubject');
    dom.thOpCategory.textContent = tr('simColCategory');
    dom.thOpCourses.textContent = tr('simColCourses');
    dom.thOpGrade.textContent = tr('simColGrade');
    dom.thOpWeight.textContent = tr('simColWeight');

    dom.opChartSubjectsTitle.textContent = tr('chartSubjectsTitle');
    dom.btnOpChartAll.textContent = tr('selectAll');
    dom.btnOpChartLuku.textContent = tr('opinnotChartFilterLuku');
    dom.btnOpChartTaito.textContent = tr('opinnotChartFilterTaito');
    dom.btnOpChartClear.textContent = tr('clearAll');
    dom.labelOpChartFullScale.textContent = tr('fullScale410');

    renderCheckinPanel();
    renderHomeCards();
    renderKeepaliveSubpage();
    renderOpinnotView();
  }

  function updateSubpageTitle() {
    if (state.activeView === 'exams') {
      dom.subpageTitle.textContent = tr('viewTitleExams');
    } else if (state.activeView === 'keepalive') {
      dom.subpageTitle.textContent = tr('viewTitleKeepalive');
    } else if (state.activeView === 'opinnot') {
      dom.subpageTitle.textContent = tr('viewTitleOpinnot');
    }
  }

  function switchView(view) {
    state.activeView = view === 'exams' || view === 'keepalive' || view === 'opinnot' ? view : 'home';
    const isHome = state.activeView === 'home';
    const isExams = state.activeView === 'exams';
    const isKeepalive = state.activeView === 'keepalive';
    const isOpinnot = state.activeView === 'opinnot';

    dom.topbarHome.classList.toggle('hidden', !isHome);
    dom.topbarSub.classList.toggle('hidden', isHome);
    dom.examTopbarActions.classList.toggle('hidden', !isExams);
    dom.opinnotTopbarActions.classList.toggle('hidden', !isOpinnot);

    dom.viewHome.classList.toggle('hidden', !isHome);
    dom.viewExams.classList.toggle('hidden', !isExams);
    dom.viewKeepalive.classList.toggle('hidden', !isKeepalive);
    dom.viewOpinnot.classList.toggle('hidden', !isOpinnot);

    updateSubpageTitle();

    if (isExams && state.allRows.length > 0 && state.activeTab === 'chart') {
      renderChart();
    }
    if (isKeepalive) {
      renderKeepaliveSubpage();
    }
    if (isOpinnot) {
      renderOpinnotView();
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

  // ---- Custom Banner ----
  function renderBanner() {
    if (state.customBanner) {
      dom.bannerImg.src = state.customBanner;
      dom.bannerImg.classList.remove('hidden');
      dom.bannerDefault.classList.add('hidden');
      dom.btnBannerReset.classList.remove('hidden');
    } else {
      dom.bannerImg.removeAttribute('src');
      dom.bannerImg.classList.add('hidden');
      dom.bannerDefault.classList.remove('hidden');
      dom.btnBannerReset.classList.add('hidden');
    }
  }

  function saveBannerToStorage(dataUrl) {
    const key = window.WilmaFortune.BANNER_STORAGE_KEY;
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      chrome.storage.local.set({ [key]: dataUrl }, () => {
        if (chrome.runtime && chrome.runtime.lastError) {
          showToast(tr('bannerSaveFailed'));
          return;
        }
        state.customBanner = dataUrl;
        renderBanner();
        showToast(tr('bannerSaved'));
      });
      return;
    }
    try {
      localStorage.setItem(key, dataUrl);
      state.customBanner = dataUrl;
      renderBanner();
      showToast(tr('bannerSaved'));
    } catch (_err) {
      showToast(tr('bannerSaveFailed'));
    }
  }

  function resetBannerStorage() {
    const key = window.WilmaFortune.BANNER_STORAGE_KEY;
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      chrome.storage.local.remove(key, () => {
        state.customBanner = null;
        renderBanner();
        showToast(tr('bannerResetDone'));
      });
      return;
    }
    try {
      localStorage.removeItem(key);
    } catch (_e) {
      // ignore
    }
    state.customBanner = null;
    renderBanner();
    showToast(tr('bannerResetDone'));
  }

  function compressStaticImage(dataUrl, mimeType, cb) {
    const img = new Image();
    img.onload = () => {
      const maxW = 1200;
      const scale = img.width > maxW ? maxW / img.width : 1;
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        cb(dataUrl);
        return;
      }
      ctx.drawImage(img, 0, 0, w, h);
      const outType = mimeType === 'image/png' ? 'image/jpeg' : mimeType;
      cb(canvas.toDataURL(outType, 0.86));
    };
    img.onerror = () => cb(dataUrl);
    img.src = dataUrl;
  }

  function handleBannerFile(file) {
    if (!file) return;
    const allowed = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];
    if (!allowed.includes(file.type)) {
      showToast(tr('bannerInvalidType'));
      return;
    }
    if (file.type === 'image/gif' && file.size > window.WilmaFortune.MAX_BANNER_BYTES) {
      showToast(tr('bannerTooLarge'));
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const rawDataUrl = String(reader.result || '');
      if (!rawDataUrl) return;
      if (file.type === 'image/gif' || file.size <= 900 * 1024) {
        if (rawDataUrl.length * 0.75 > window.WilmaFortune.MAX_BANNER_BYTES) {
          showToast(tr('bannerTooLarge'));
          return;
        }
        saveBannerToStorage(rawDataUrl);
        return;
      }

      compressStaticImage(rawDataUrl, file.type, (compressedUrl) => {
        if (compressedUrl.length * 0.75 > window.WilmaFortune.MAX_BANNER_BYTES) {
          showToast(tr('bannerTooLarge'));
          return;
        }
        saveBannerToStorage(compressedUrl);
      });
    };
    reader.readAsDataURL(file);
  }

  // ---- Daily Check-in & Fortune ----
  function renderCheckinPanel() {
    const now = new Date();
    const todayKey = window.WilmaFortune.getLocalDateKey(now);
    dom.checkinDate.textContent = window.WilmaFortune.formatDisplayDate(now, state.lang);

    const streak = window.WilmaFortune.getEffectiveStreak(state.checkin, now);
    if (streak > 0) {
      dom.checkinStreak.textContent = `🔥 ${tr('streakLabel', { days: streak })}`;
      dom.checkinStreak.classList.remove('hidden');
    } else {
      dom.checkinStreak.classList.add('hidden');
    }

    const checkedToday = state.checkin && state.checkin.lastCheckInDate === todayKey;
    dom.checkinBefore.classList.toggle('hidden', checkedToday);
    dom.checkinAfter.classList.toggle('hidden', !checkedToday);

    if (checkedToday) {
      const fortune = window.WilmaFortune.getDailyFortune(todayKey, state.lang);
      dom.fortuneLevel.className = `fortune-level tone-${fortune.tone}`;
      dom.fortuneLevel.textContent = fortune.level;
      dom.fortuneGoodText.textContent = fortune.good.join(' · ');
      dom.fortuneAvoidText.textContent = fortune.avoid.join(' · ');
    }
  }

  function handleCheckinClick() {
    const res = window.WilmaFortune.computeCheckInUpdate(state.checkin, new Date());
    state.checkin = res.state;
    const key = window.WilmaFortune.CHECKIN_STORAGE_KEY;
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      chrome.storage.local.set({ [key]: state.checkin });
    } else {
      try {
        localStorage.setItem(key, JSON.stringify(state.checkin));
      } catch (_e) {
        // ignore
      }
    }
    renderCheckinPanel();
  }

  // ---- Home Bento Cards ----
  function formatPingTime(isoStr) {
    if (!isoStr) return '';
    const d = new Date(isoStr);
    if (Number.isNaN(d.getTime())) return '';
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`;
  }

  function renderHomeCards() {
    // Card 1: Exams summary
    if (state.allRows && state.allRows.length > 0) {
      const overall = window.WilmaParser.computeOverallStats(state.allRows);
      if (overall.average !== null) {
        dom.cardExamsMetric.textContent = tr('cardExamsAvg', { avg: overall.average.toFixed(2) });
      } else if (overall.pointsAvgPct !== null) {
        dom.cardExamsMetric.textContent = `${overall.pointsAvgPct.toFixed(1)}%`;
      } else {
        dom.cardExamsMetric.textContent = `${overall.gradedCount} / ${overall.totalCount}`;
      }
      dom.cardExamsSub.textContent = tr('cardExamsSummary', {
        count: overall.totalCount,
        graded: overall.gradedCount
      });
    } else {
      dom.cardExamsMetric.textContent = tr('cardExamsEmpty');
      dom.cardExamsSub.textContent = tr('cardExamsEmptySub');
    }

    // Card 2: Keep-alive summary (pure display)
    const ka = window.WilmaKeepalive.normalizeState(state.keepalive);
    const list = window.WilmaKeepalive.sortInstances(ka.instances);

    dom.cardKaDot.className = 'ka-dot';
    dom.cardKaPill.className = 'card-status-pill';
    if (!ka.enabled) {
      dom.cardKaDot.classList.add('dot-off');
      dom.cardKaPill.classList.add('pill-off');
      dom.cardKaBadge.textContent = tr('cardKaBadgeOff');
    } else if (ka.status === 'ok') {
      dom.cardKaDot.classList.add('dot-ok');
      dom.cardKaPill.classList.add('pill-ok');
      dom.cardKaBadge.textContent = tr('cardKaBadgeOn');
    } else if (ka.status === 'expired') {
      dom.cardKaDot.classList.add('dot-expired');
      dom.cardKaPill.classList.add('pill-expired');
      dom.cardKaBadge.textContent = tr('cardKaBadgeExpired');
    } else if (ka.status === 'error') {
      dom.cardKaDot.classList.add('dot-warn');
      dom.cardKaPill.classList.add('pill-warn');
      dom.cardKaBadge.textContent = tr('cardKaBadgeError');
    } else {
      dom.cardKaDot.classList.add('dot-off');
      dom.cardKaPill.classList.add('pill-off');
      dom.cardKaBadge.textContent = tr('cardKaBadgeWaiting');
    }

    if (list.length === 0) {
      dom.cardKaMetric.textContent = tr('cardKaNoInstances');
    } else if (list.length === 1) {
      try {
        dom.cardKaMetric.textContent = new URL(list[0].origin).hostname;
      } catch (_e) {
        dom.cardKaMetric.textContent = list[0].origin;
      }
    } else {
      dom.cardKaMetric.textContent = tr('cardKaInstancesCount', { count: list.length });
    }

    const timeStr = formatPingTime(ka.lastPingAt);
    dom.cardKaSub.textContent = timeStr ? tr('kaLastPing', { time: timeStr }) : tr('kaNeverPinged');

    // Card 3: Opinnot & Yhteishaku summary (pure display)
    if (dom.cardOpinnotMetric) {
      if (state.opinnotSubjects && state.opinnotSubjects.length > 0) {
        const metrics = window.WilmaOpinnot.computeYhteishakuMetrics(state.opinnotSubjects, {
          overrides: state.opinnotOverrides
        });
        const lukuStr = metrics.lukuaine.avg !== null ? metrics.lukuaine.avg.toFixed(2) : '-';
        const allStr = metrics.all.avg !== null ? metrics.all.avg.toFixed(2) : '-';
        dom.cardOpinnotMetric.textContent = tr('cardOpinnotMetric', { luku: lukuStr, all: allStr });
        dom.cardOpinnotSub.textContent = tr('cardOpinnotSub', { count: metrics.all.count });
      } else {
        dom.cardOpinnotMetric.textContent = tr('cardOpinnotEmpty');
        dom.cardOpinnotSub.textContent = tr('cardOpinnotEmptySub');
      }
    }
  }

  // ---- Keep-Alive Sub-page ----
  function renderKeepaliveSubpage() {
    if (!dom.kaPageDot) return;
    const ka = window.WilmaKeepalive.normalizeState(state.keepalive);
    const list = window.WilmaKeepalive.sortInstances(ka.instances);
    const periodMin = window.WilmaKeepalive.clampPeriodMinutes(ka.periodMinutes);
    dom.kaToggle.checked = Boolean(ka.enabled);
    dom.kaPageDesc.textContent = tr('kaPageControlDesc', { min: periodMin });
    dom.kaToggleLabel.textContent = tr('kaToggleLabel', { min: periodMin });
    if (document.activeElement !== dom.kaIntervalInput) {
      dom.kaIntervalInput.value = String(periodMin);
    }
    dom.kaPresetGroup.querySelectorAll('.ka-preset-btn').forEach((btn) => {
      const m = Number(btn.dataset.minutes);
      btn.classList.toggle('active', m === periodMin);
    });

    dom.kaPageDot.className = 'ka-dot';
    if (!ka.enabled) {
      dom.kaPageDot.classList.add('dot-off');
      dom.kaPageStatus.textContent = tr('kaStatusOff');
    } else if (ka.status === 'ok') {
      dom.kaPageDot.classList.add('dot-ok');
      dom.kaPageStatus.textContent = tr('kaStatusRunning');
    } else if (ka.status === 'expired') {
      dom.kaPageDot.classList.add('dot-expired');
      dom.kaPageStatus.textContent = tr('kaStatusExpired');
    } else if (ka.status === 'error') {
      dom.kaPageDot.classList.add('dot-warn');
      dom.kaPageStatus.textContent = tr('kaStatusError');
    } else {
      dom.kaPageDot.classList.add('dot-off');
      dom.kaPageStatus.textContent = tr('kaStatusWaiting');
    }

    const timeStr = formatPingTime(ka.lastPingAt);
    dom.kaPageTime.textContent = timeStr ? tr('kaLastPing', { time: timeStr }) : tr('kaNeverPinged');

    dom.kaInstancesCount.textContent = String(list.length);
    dom.kaInstancesList.textContent = '';

    if (list.length === 0) {
      dom.kaInstancesList.classList.add('hidden');
      dom.kaInstancesEmpty.classList.remove('hidden');
      return;
    }

    dom.kaInstancesList.classList.remove('hidden');
    dom.kaInstancesEmpty.classList.add('hidden');

    const frag = document.createDocumentFragment();
    for (let i = 0; i < list.length; i += 1) {
      const inst = list[i];
      let hostname = inst.origin;
      try {
        hostname = new URL(inst.origin).hostname;
      } catch (_err) {
        // fallback to origin
      }

      const row = document.createElement('div');
      row.className = 'ka-instance-row';

      const left = document.createElement('div');
      left.className = 'ka-instance-left';

      const dot = document.createElement('span');
      dot.className = 'ka-dot ';
      dot.className += !ka.enabled
        ? 'dot-off'
        : inst.status === 'ok'
          ? 'dot-ok'
          : inst.status === 'expired'
            ? 'dot-expired'
            : 'dot-warn';

      const infoWrap = document.createElement('div');
      const domainEl = document.createElement('div');
      domainEl.className = 'ka-instance-domain';
      domainEl.textContent = hostname;

      const metaEl = document.createElement('div');
      metaEl.className = 'ka-instance-meta';
      const instStatusText = !ka.enabled
        ? tr('kaStatusOff')
        : inst.status === 'ok'
          ? tr('kaStatusRunning')
          : inst.status === 'expired'
            ? tr('kaStatusExpired')
            : tr('kaStatusError');
      const pTime = formatPingTime(inst.lastPingAt);
      const okTime = formatPingTime(inst.lastSuccessAt);
      const metaParts = [instStatusText];
      if (pTime) metaParts.push(tr('kaLastPing', { time: pTime }));
      if (okTime && inst.status !== 'ok') metaParts.push(tr('kaLastSuccess', { time: okTime }));
      metaEl.textContent = metaParts.join(' · ');

      infoWrap.appendChild(domainEl);
      infoWrap.appendChild(metaEl);
      left.appendChild(dot);
      left.appendChild(infoWrap);

      const right = document.createElement('div');
      right.className = 'ka-instance-right';

      const removeBtn = document.createElement('button');
      removeBtn.type = 'button';
      removeBtn.className = 'link-btn';
      removeBtn.textContent = tr('kaRemoveInstance');
      removeBtn.addEventListener('click', () => {
        if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
          chrome.runtime.sendMessage({ type: 'KEEPALIVE_REMOVE_INSTANCE', origin: inst.origin }, (resp) => {
            if (chrome.runtime.lastError) return;
            if (resp && resp.state) {
              state.keepalive = window.WilmaKeepalive.normalizeState(resp.state);
              renderHomeCards();
              renderKeepaliveSubpage();
            }
          });
        }
      });

      right.appendChild(removeBtn);
      row.appendChild(left);
      row.appendChild(right);
      frag.appendChild(row);
    }

    dom.kaInstancesList.appendChild(frag);
  }

  function loadKeepaliveState() {
    if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
      chrome.runtime.sendMessage({ type: 'KEEPALIVE_GET_STATE' }, (resp) => {
        if (chrome.runtime.lastError) return;
        if (resp && resp.state) {
          state.keepalive = window.WilmaKeepalive.normalizeState(resp.state);
          renderHomeCards();
          renderKeepaliveSubpage();
        }
      });
    }
  }

  function saveKeepaliveInterval(minutes) {
    const raw = Number(minutes);
    if (!Number.isFinite(raw) || raw < 1 || raw > 60 || Math.floor(raw) !== raw) {
      showToast(tr('kaIntervalInvalid'));
      return;
    }
    const val = window.WilmaKeepalive.clampPeriodMinutes(raw);
    if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
      chrome.runtime.sendMessage({ type: 'KEEPALIVE_SET_INTERVAL', periodMinutes: val }, (resp) => {
        if (chrome.runtime.lastError) return;
        if (resp && resp.state) {
          state.keepalive = window.WilmaKeepalive.normalizeState(resp.state);
          renderHomeCards();
          renderKeepaliveSubpage();
          showToast(tr('kaIntervalSaved', { min: state.keepalive.periodMinutes }));
        }
      });
    } else {
      state.keepalive = window.WilmaKeepalive.computeAggregateState(
        state.keepalive.enabled,
        state.keepalive.instances,
        val
      );
      renderKeepaliveSubpage();
      showToast(tr('kaIntervalSaved', { min: val }));
    }
  }

  // ---- Independent Opinnot & Yhteishaku Sub-page ----
  function getOpinnotCategoryLabel(category) {
    if (category === 'lukuaine') return tr('catLukuaine');
    if (category === 'taito') return tr('catTaito');
    if (category === 'valinnainen') return tr('catValinnainen');
    return tr('catOther');
  }

  function getIncludedIdsForPreset(preset) {
    const list = state.opinnotSubjects || [];
    const set = new Set();
    if (preset === 'custom') {
      state.opinnotCustomIncluded.forEach((id) => set.add(id));
      return set;
    }
    for (let i = 0; i < list.length; i += 1) {
      const s = list[i];
      if (s.gradeNumeric === null || s.category === 'other') continue;
      if (preset === 'luma' && s.isLuma) set.add(s.id);
      else if (preset === 'lang' && s.isLanguage) set.add(s.id);
      else if (preset === 'lukuaine' && s.category === 'lukuaine') set.add(s.id);
      else if (preset === 'all' && (s.category === 'lukuaine' || s.category === 'taito')) set.add(s.id);
    }
    return set;
  }

  function applyOpinnotPreset(preset) {
    state.opinnotPreset = preset;
    if (preset !== 'custom') {
      state.opinnotCustomIncluded = getIncludedIdsForPreset(preset);
    }
    renderOpinnotYhteishaku();
  }

  function showOpinnotEmpty(titleKey, descKey) {
    state.opinnotEmptyTitleKey = titleKey || 'opinnotNoTableTitle';
    state.opinnotEmptyDescKey = descKey || 'opinnotNoTableDesc';
    dom.opinnotEmptyTitle.textContent = tr(state.opinnotEmptyTitleKey);
    dom.opinnotEmptyDesc.textContent = tr(state.opinnotEmptyDescKey);
    dom.opinnotEmptyState.classList.remove('hidden');
    dom.opinnotContent.classList.add('hidden');
  }

  function showOpinnotContent() {
    state.opinnotEmptyTitleKey = null;
    state.opinnotEmptyDescKey = null;
    dom.opinnotEmptyState.classList.add('hidden');
    dom.opinnotContent.classList.remove('hidden');
  }

  function loadOpinnotPayload(payload) {
    state.opinnotSubjects = Array.isArray(payload.subjects) ? payload.subjects : [];
    state.opinnotMeta = payload.meta || {};
    state.opinnotOverrides = {};

    const validIds = new Set(state.opinnotSubjects.map((s) => s.id));
    Object.keys(state.opinnotWeights).forEach((id) => {
      if (!validIds.has(id)) delete state.opinnotWeights[id];
    });

    const plottable = state.opinnotSubjects
      .filter((s) => s.category === 'lukuaine' && (s.gradeNumeric !== null || (s.courses || []).some((c) => c.gradeNumeric !== null)))
      .map((s) => s.id);
    state.opinnotChartSelected = new Set(plottable);
    state.opinnotCustomIncluded = getIncludedIdsForPreset(state.opinnotPreset === 'custom' ? 'luma' : state.opinnotPreset);

    renderHomeCards();
    renderOpinnotView();
  }

  function saveOpinnotToStorage(payload) {
    const key = window.WilmaOpinnot.OPINNOT_STORAGE_KEY;
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      chrome.storage.local.set({ [key]: payload });
    }
  }

  async function scrapeOpinnotActiveTab(options) {
    const opts = options || {};
    const silent = Boolean(opts.silent);

    if (typeof chrome === 'undefined' || !chrome.tabs || !chrome.scripting) {
      if (!silent && state.opinnotSubjects.length === 0) {
        showOpinnotEmpty('opinnotNoTableTitle', 'opinnotNoTableDesc');
      }
      return;
    }

    try {
      const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
      const activeTab = tabs && tabs[0];
      if (!activeTab || !activeTab.id) return;
      const url = activeTab.url || '';
      if (/^(chrome|edge|about|devtools):/i.test(url)) return;

      await chrome.scripting.executeScript({
        target: { tabId: activeTab.id },
        files: ['lib/opinnot.js']
      });

      const results = await chrome.scripting.executeScript({
        target: { tabId: activeTab.id },
        func: () => {
          if (!window.WilmaOpinnot) {
            return { ok: false, errorCode: 'NO_DOC' };
          }
          return window.WilmaOpinnot.extractOpinnotFromDocument(document);
        }
      });

      const res = results && results[0] ? results[0].result : null;
      if (!res || !res.ok || !Array.isArray(res.subjects) || res.subjects.length === 0) {
        if (!silent || state.opinnotSubjects.length === 0) {
          showOpinnotEmpty('opinnotNoTableTitle', 'opinnotNoTableDesc');
        }
        return;
      }

      res.meta = Object.assign({}, res.meta, { sourceType: 'page' });
      saveOpinnotToStorage(res);
      loadOpinnotPayload(res);
      if (!silent) {
        showToast(tr('opinnotImported', { count: res.subjects.length, name: 'Wilma' }));
      }
    } catch (_err) {
      if (!silent && state.opinnotSubjects.length === 0) {
        showOpinnotEmpty('opinnotNoTableTitle', 'opinnotNoTableDesc');
      }
    }
  }

  function handleOpinnotHtmlFile(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const html = String(reader.result || '');
        const parser = new DOMParser();
        const doc = parser.parseFromString(html, 'text/html');
        const res = window.WilmaOpinnot.extractOpinnotFromDocument(doc);
        if (!res || !res.ok || !Array.isArray(res.subjects) || res.subjects.length === 0) {
          showToast(tr('opinnotHtmlNoTable'));
          return;
        }
        res.meta = Object.assign({}, res.meta, { sourceType: 'file', fileName: file.name });
        saveOpinnotToStorage(res);
        loadOpinnotPayload(res);
        showToast(tr('opinnotImported', { count: res.subjects.length, name: file.name }));
      } catch (err) {
        showToast(tr('toastParseFailed', { msg: err.message }));
      }
    };
    reader.readAsText(file, 'utf-8');
  }

  function renderOpinnotSimBar() {
    const overrideCount = Object.keys(state.opinnotOverrides).length;
    dom.opinnotSimBar.classList.toggle('hidden', overrideCount === 0);
    if (overrideCount > 0) {
      dom.opinnotSimText.textContent = tr('simBannerText', { count: overrideCount });
    }
  }

  function getSubjectWeight(subjectId) {
    if (!Object.prototype.hasOwnProperty.call(state.opinnotWeights, subjectId)) {
      return 1;
    }
    return window.WilmaOpinnot.parseWeight(state.opinnotWeights[subjectId]);
  }

  function updateWeightedSummaryDisplay() {
    document.querySelectorAll('.yh-preset-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.preset === state.opinnotPreset);
    });

    const includedSet = getIncludedIdsForPreset(state.opinnotPreset);
    const weighted = window.WilmaOpinnot.computeWeightedAverage(
      state.opinnotSubjects,
      includedSet,
      state.opinnotWeights,
      state.opinnotOverrides
    );

    dom.yhWeightedVal.textContent = weighted.avg !== null ? weighted.avg.toFixed(2) : '-';
    dom.yhWeightedMeta.textContent = tr('yhWeightedResult', {
      avg: weighted.avg !== null ? weighted.avg.toFixed(2) : '-',
      count: weighted.subjectCount,
      weight: weighted.totalWeight
    });

    return includedSet;
  }

  function renderOpinnotYhteishaku() {
    const metrics = window.WilmaOpinnot.computeYhteishakuMetrics(state.opinnotSubjects, {
      overrides: state.opinnotOverrides,
      includeGradBonus: state.opinnotBonusGrad,
      includeFirstChoiceBonus: state.opinnotBonusFirstChoice
    });

    dom.yhLukuVal.textContent = metrics.lukuaine.avg !== null ? metrics.lukuaine.avg.toFixed(2) : '-';
    dom.yhLukuSub.textContent = tr('yhLukuaineSub', { count: metrics.lukuaine.count });

    dom.yhAllVal.textContent = metrics.all.avg !== null ? metrics.all.avg.toFixed(2) : '-';
    dom.yhAllSub.textContent = tr('yhAllSub', { count: metrics.all.count });

    dom.yhTaitoVal.textContent = metrics.taito.top3Avg !== null ? metrics.taito.top3Avg.toFixed(2) : '-';
    dom.yhTaitoSub.textContent = tr('yhTaitoSub', {
      top3: metrics.taito.top3Grades.length > 0 ? metrics.taito.top3Grades.join(', ') : '-',
      all: metrics.taito.avg !== null ? metrics.taito.avg.toFixed(2) : '-'
    });

    const maxPts = 24 + metrics.ammatillinen.gradBonus + metrics.ammatillinen.firstChoiceBonus;
    dom.yhAmmVal.textContent = `${metrics.ammatillinen.totalPoints} / ${maxPts} p`;
    dom.yhAmmSub.textContent = tr('yhAmmatillinenSub', {
      school: metrics.ammatillinen.schoolPoints,
      yleinen: metrics.ammatillinen.yleinenPoints,
      taito: metrics.ammatillinen.painotettavatPoints
    });

    dom.yhBonusGrad.checked = state.opinnotBonusGrad;
    dom.yhBonusFirst.checked = state.opinnotBonusFirstChoice;

    const includedSet = updateWeightedSummaryDisplay();

    // Interactive subject chips for custom inclusion & custom numeric weight input
    dom.yhWeightChips.textContent = '';
    const frag = document.createDocumentFragment();
    const numericSubjects = state.opinnotSubjects.filter((s) => s.gradeNumeric !== null && s.category !== 'other');
    for (let i = 0; i < numericSubjects.length; i += 1) {
      const s = numericSubjects[i];
      const included = includedSet.has(s.id);
      const currentWeight = getSubjectWeight(s.id);
      const effGrade = window.WilmaOpinnot.getEffectiveGrade(s, state.opinnotOverrides);

      const chip = document.createElement('div');
      chip.className = included ? 'yh-chip is-included' : 'yh-chip';

      const nameBtn = document.createElement('button');
      nameBtn.type = 'button';
      nameBtn.className = 'yh-chip-name';
      nameBtn.textContent = `${s.name} (${effGrade})`;
      nameBtn.addEventListener('click', () => {
        const nextSet = getIncludedIdsForPreset(state.opinnotPreset);
        if (nextSet.has(s.id)) {
          nextSet.delete(s.id);
        } else {
          nextSet.add(s.id);
        }
        state.opinnotPreset = 'custom';
        state.opinnotCustomIncluded = nextSet;
        renderOpinnotYhteishaku();
      });

      const wWrap = document.createElement('label');
      wWrap.className = currentWeight !== 1 ? 'yh-chip-weight-wrap is-custom-weight' : 'yh-chip-weight-wrap';
      wWrap.addEventListener('click', (e) => e.stopPropagation());

      const wPrefix = document.createElement('span');
      wPrefix.className = 'yh-chip-x';
      wPrefix.textContent = '×';

      const wInput = document.createElement('input');
      wInput.type = 'number';
      wInput.className = 'yh-chip-weight-input';
      wInput.min = '0';
      wInput.max = '100';
      wInput.step = 'any';
      wInput.inputMode = 'decimal';
      wInput.value = String(currentWeight);
      wInput.setAttribute('aria-label', `${s.name} ${tr('simColWeight')}`);
      wInput.addEventListener('click', (e) => e.stopPropagation());

      wInput.addEventListener('input', () => {
        const raw = wInput.value.trim();
        if (raw === '') {
          delete state.opinnotWeights[s.id];
          wWrap.classList.remove('is-custom-weight');
          updateWeightedSummaryDisplay();
          return;
        }
        const parsed = Number(raw.replace(',', '.'));
        if (Number.isFinite(parsed) && parsed >= 0) {
          const w = window.WilmaOpinnot.parseWeight(parsed);
          if (w === 1) {
            delete state.opinnotWeights[s.id];
          } else {
            state.opinnotWeights[s.id] = w;
          }
          wWrap.classList.toggle('is-custom-weight', w !== 1);
          if (w !== 1 && !chip.classList.contains('is-included')) {
            const nextSet = getIncludedIdsForPreset(state.opinnotPreset);
            nextSet.add(s.id);
            state.opinnotPreset = 'custom';
            state.opinnotCustomIncluded = nextSet;
            chip.classList.add('is-included');
          }
          updateWeightedSummaryDisplay();
        }
      });

      const commitChipWeight = () => {
        const raw = wInput.value.trim();
        const normalized = raw === '' ? 1 : window.WilmaOpinnot.parseWeight(raw);
        if (normalized === 1) {
          delete state.opinnotWeights[s.id];
        } else {
          state.opinnotWeights[s.id] = normalized;
        }
        wInput.value = String(normalized);
        wWrap.classList.toggle('is-custom-weight', normalized !== 1);
        updateWeightedSummaryDisplay();
        renderOpinnotSubjectsTable();
      };

      wInput.addEventListener('change', commitChipWeight);
      wInput.addEventListener('blur', commitChipWeight);

      wWrap.appendChild(wPrefix);
      wWrap.appendChild(wInput);

      chip.appendChild(nameBtn);
      chip.appendChild(wWrap);
      frag.appendChild(chip);
    }
    dom.yhWeightChips.appendChild(frag);
  }

  function renderOpinnotSubjectsTable() {
    dom.opinnotSubjectsTbody.textContent = '';
    const frag = document.createDocumentFragment();
    const list = state.opinnotSubjects || [];

    for (let i = 0; i < list.length; i += 1) {
      const s = list[i];
      const trEl = document.createElement('tr');

      const tdName = document.createElement('td');
      tdName.className = 'col-subject';
      tdName.textContent = s.name;
      if (s.groupName) {
        tdName.title = s.groupName;
      }
      trEl.appendChild(tdName);

      const tdCat = document.createElement('td');
      tdCat.className = 'td-center';
      const badge = document.createElement('span');
      badge.className = `cat-badge cat-${s.category}`;
      badge.textContent = getOpinnotCategoryLabel(s.category);
      tdCat.appendChild(badge);
      trEl.appendChild(tdCat);

      const tdCourses = document.createElement('td');
      tdCourses.className = 'course-trail';
      if (s.courses && s.courses.length > 0) {
        tdCourses.textContent = s.courses
          .map((c) => `${c.code || c.stageLabel}: ${c.gradeRaw || '-'}`)
          .join(' → ');
      } else {
        tdCourses.textContent = '-';
      }
      trEl.appendChild(tdCourses);

      const tdGrade = document.createElement('td');
      tdGrade.className = 'td-center';
      if (s.gradeNumeric !== null && s.category !== 'other') {
        const wrap = document.createElement('div');
        wrap.className = 'sim-grade-wrap';

        const sel = document.createElement('select');
        const isModified = Object.prototype.hasOwnProperty.call(state.opinnotOverrides, s.id);
        const effVal = window.WilmaOpinnot.getEffectiveGrade(s, state.opinnotOverrides);
        sel.className = isModified ? 'sim-grade-select is-modified' : 'sim-grade-select';

        for (let g = 10; g >= 4; g -= 1) {
          const opt = document.createElement('option');
          opt.value = String(g);
          opt.textContent = String(g);
          if (Math.round(effVal) === g) opt.selected = true;
          sel.appendChild(opt);
        }

        sel.addEventListener('change', () => {
          const chosen = Number(sel.value);
          if (chosen === s.gradeNumeric) {
            delete state.opinnotOverrides[s.id];
          } else {
            state.opinnotOverrides[s.id] = chosen;
          }
          renderOpinnotSimBar();
          renderOpinnotYhteishaku();
          renderOpinnotSubjectsTable();
          renderHomeCards();
        });

        wrap.appendChild(sel);
        if (isModified) {
          const actual = document.createElement('span');
          actual.className = 'sim-actual-tag';
          actual.textContent = tr('simRealLabel', { val: s.gradeNumeric });
          wrap.appendChild(actual);
        }
        tdGrade.appendChild(wrap);
      } else {
        const pill = document.createElement('span');
        pill.className = 'grade-pill pill-gray';
        pill.textContent = s.gradeRaw || '-';
        tdGrade.appendChild(pill);
      }
      trEl.appendChild(tdGrade);

      const tdWeight = document.createElement('td');
      tdWeight.className = 'td-center';
      if (s.gradeNumeric !== null && s.category !== 'other') {
        const currentWeight = getSubjectWeight(s.id);
        const wInput = document.createElement('input');
        wInput.type = 'number';
        wInput.className = currentWeight !== 1 ? 'weight-input is-custom-weight' : 'weight-input';
        wInput.min = '0';
        wInput.max = '100';
        wInput.step = 'any';
        wInput.inputMode = 'decimal';
        wInput.value = String(currentWeight);
        wInput.setAttribute('aria-label', `${s.name} ${tr('simColWeight')}`);

        wInput.addEventListener('input', () => {
          const raw = wInput.value.trim();
          if (raw === '') {
            delete state.opinnotWeights[s.id];
            wInput.classList.remove('is-custom-weight');
            updateWeightedSummaryDisplay();
            return;
          }
          const parsed = Number(raw.replace(',', '.'));
          if (Number.isFinite(parsed) && parsed >= 0) {
            const w = window.WilmaOpinnot.parseWeight(parsed);
            if (w === 1) {
              delete state.opinnotWeights[s.id];
            } else {
              state.opinnotWeights[s.id] = w;
            }
            wInput.classList.toggle('is-custom-weight', w !== 1);
            updateWeightedSummaryDisplay();
          }
        });

        const commitTableWeight = () => {
          const raw = wInput.value.trim();
          const normalized = raw === '' ? 1 : window.WilmaOpinnot.parseWeight(raw);
          if (normalized === 1) {
            delete state.opinnotWeights[s.id];
          } else {
            state.opinnotWeights[s.id] = normalized;
          }
          wInput.value = String(normalized);
          wInput.classList.toggle('is-custom-weight', normalized !== 1);
          renderOpinnotYhteishaku();
        };

        wInput.addEventListener('change', commitTableWeight);
        wInput.addEventListener('blur', commitTableWeight);

        tdWeight.appendChild(wInput);
      } else {
        tdWeight.textContent = '-';
      }
      trEl.appendChild(tdWeight);

      frag.appendChild(trEl);
    }

    dom.opinnotSubjectsTbody.appendChild(frag);
  }

  function renderOpinnotChartSidebar() {
    dom.opChartSubjectList.textContent = '';
    const list = (state.opinnotSubjects || []).filter((s) => s.category !== 'other');
    const colorMap = window.WilmaChart.getSubjectColorMap(state.opinnotSubjects.map((s) => s.name));
    const frag = document.createDocumentFragment();

    for (let i = 0; i < list.length; i += 1) {
      const s = list[i];
      const numericCount = (s.courses || []).filter((c) => typeof c.gradeNumeric === 'number').length || (s.gradeNumeric !== null ? 1 : 0);
      const item = document.createElement('label');
      item.className = numericCount === 0 ? 'subject-check-item is-disabled' : 'subject-check-item';

      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = state.opinnotChartSelected.has(s.id);
      cb.addEventListener('change', () => {
        if (cb.checked) state.opinnotChartSelected.add(s.id);
        else state.opinnotChartSelected.delete(s.id);
        renderOpinnotChart();
      });

      const swatch = document.createElement('span');
      swatch.className = 'subject-swatch';
      swatch.style.backgroundColor = colorMap[s.name] || '#3b5bdb';

      const nameSpan = document.createElement('span');
      nameSpan.className = 'subject-check-name';
      nameSpan.textContent = s.name;
      nameSpan.title = s.name;

      const countSpan = document.createElement('span');
      countSpan.className = 'subject-check-count';
      countSpan.textContent = String(numericCount);

      item.appendChild(cb);
      item.appendChild(swatch);
      item.appendChild(nameSpan);
      item.appendChild(countSpan);
      frag.appendChild(item);
    }

    dom.opChartSubjectList.appendChild(frag);
  }

  function renderOpinnotChart() {
    const chartData = window.WilmaChart.prepareStageChartData(
      state.opinnotSubjects,
      state.opinnotChartSelected,
      { fullScale: state.opinnotChartFullScale }
    );

    if (state.opinnotChartSelected.size === 0) {
      dom.opChartCanvas.textContent = '';
      dom.opChartTooltip.classList.add('hidden');
      dom.opChartEmpty.textContent = tr('opinnotChartEmptyNoSel');
      dom.opChartEmpty.classList.remove('hidden');
      return;
    }

    if (chartData.totalPoints === 0) {
      dom.opChartCanvas.textContent = '';
      dom.opChartTooltip.classList.add('hidden');
      dom.opChartEmpty.textContent = tr('opinnotChartEmptyNoData');
      dom.opChartEmpty.classList.remove('hidden');
      return;
    }

    dom.opChartEmpty.classList.add('hidden');
    window.WilmaChart.renderStageLineChart(dom.opChartCanvas, dom.opChartTooltip, chartData, {
      stagePrefix: tr('opinnotStagePrefix'),
      stageLabel: tr('opinnotTooltipStage'),
      gradeLabel: tr('colGrade'),
      avgText: chartData.overallAvg !== null ? tr('chartAvgLine', { avg: chartData.overallAvg.toFixed(2) }) : ''
    });
  }

  function switchOpinnotTab(tab) {
    state.opinnotActiveTab = tab;
    const isYh = tab === 'yh';
    const isSubj = tab === 'subjects';
    const isChart = tab === 'chart';

    dom.opinnotTabYh.classList.toggle('active', isYh);
    dom.opinnotTabYh.setAttribute('aria-selected', String(isYh));
    dom.opinnotTabSubjects.classList.toggle('active', isSubj);
    dom.opinnotTabSubjects.setAttribute('aria-selected', String(isSubj));
    dom.opinnotTabChart.classList.toggle('active', isChart);
    dom.opinnotTabChart.setAttribute('aria-selected', String(isChart));

    dom.opinnotPanelYh.classList.toggle('hidden', !isYh);
    dom.opinnotPanelSubjects.classList.toggle('hidden', !isSubj);
    dom.opinnotPanelChart.classList.toggle('hidden', !isChart);

    if (isChart && state.opinnotSubjects.length > 0 && state.activeView === 'opinnot') {
      renderOpinnotChart();
    }
  }

  function renderOpinnotView() {
    if (!dom.opinnotContent) return;
    if (!state.opinnotSubjects || state.opinnotSubjects.length === 0) {
      showOpinnotEmpty(
        state.opinnotEmptyTitleKey || 'opinnotNoTableTitle',
        state.opinnotEmptyDescKey || 'opinnotNoTableDesc'
      );
      return;
    }
    showOpinnotContent();
    renderOpinnotSimBar();
    renderOpinnotYhteishaku();
    renderOpinnotSubjectsTable();
    renderOpinnotChartSidebar();
    if (state.activeView === 'opinnot' && state.opinnotActiveTab === 'chart') {
      renderOpinnotChart();
    }
  }

  // ---- Exams Sub-page Logic ----
  function showEmptyState(titleKey, descKey, vars) {
    state.emptyStateTitleKey = titleKey || 'noTableTitle';
    state.emptyStateDescKey = descKey || 'noTableDesc';
    state.emptyStateVars = vars || null;
    dom.emptyTitle.textContent = tr(state.emptyStateTitleKey, state.emptyStateVars);
    dom.emptyDesc.textContent = tr(state.emptyStateDescKey, state.emptyStateVars);
    dom.emptyState.classList.remove('hidden');
    dom.mainContent.classList.add('hidden');
    dom.footerBar.classList.add('hidden');
    dom.examMetaBar.classList.add('hidden');
  }

  function showMainContent() {
    state.emptyStateTitleKey = null;
    state.emptyStateDescKey = null;
    state.emptyStateVars = null;
    dom.emptyState.classList.add('hidden');
    dom.mainContent.classList.remove('hidden');
    dom.footerBar.classList.remove('hidden');
    dom.examMetaBar.classList.remove('hidden');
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
    renderHomeCards();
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
    if (state.activeView === 'exams' && state.activeTab === 'chart') {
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

    if (isChart && state.allRows.length > 0 && state.activeView === 'exams') {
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
      renderHomeCards();
      showEmptyState('emptyTableTitle', 'emptyTableDesc');
      return;
    }

    const { subjectList, schoolCountBySubject } = window.WilmaChart.getSubjectGradeCounts(state.allRows);
    const defaultSelected = subjectList.filter((s) => (schoolCountBySubject[s] || 0) > 0);
    state.chartSelectedSubjects = new Set(defaultSelected.length > 0 ? defaultSelected : subjectList);

    render();
  }

  async function scrapeActiveTab(options) {
    const opts = options || {};
    const silent = Boolean(opts.silent);

    if (typeof chrome === 'undefined' || !chrome.tabs || !chrome.scripting) {
      if (!silent && state.allRows.length === 0) {
        showEmptyState('noEnvTitle', 'noEnvDesc');
      }
      return;
    }

    try {
      const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
      const activeTab = tabs && tabs[0];
      if (!activeTab || !activeTab.id) {
        if (!silent && state.allRows.length === 0) {
          showEmptyState('noTabTitle', 'noTabDesc');
        }
        return;
      }

      const url = activeTab.url || '';
      if (/^(chrome|edge|about|devtools):/i.test(url)) {
        if (!silent && state.allRows.length === 0) {
          showEmptyState('restrictedTitle', 'restrictedDesc');
        }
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
        if (!silent || state.allRows.length === 0) {
          const descKey = res && res.errorCode === 'NO_DOC' ? 'noDocError' : 'noTableError';
          showEmptyState('noTableTitle', descKey);
        }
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
            renderHomeCards();
            renderKeepaliveSubpage();
          }
        });
      }
    } catch (err) {
      if (silent && state.allRows.length > 0) {
        return;
      }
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
    // Navigation
    dom.btnBackHome.addEventListener('click', () => switchView('home'));
    dom.cardExams.addEventListener('click', () => switchView('exams'));
    dom.cardKeepalive.addEventListener('click', () => switchView('keepalive'));
    dom.cardOpinnot.addEventListener('click', () => switchView('opinnot'));

    // Language switch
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

    // Banner & Check-in
    dom.inputBannerFile.addEventListener('change', (e) => {
      handleBannerFile(e.target.files && e.target.files[0]);
      e.target.value = '';
    });
    dom.btnBannerReset.addEventListener('click', resetBannerStorage);
    dom.btnCheckin.addEventListener('click', handleCheckinClick);

    // Exams Topbar & Empty State
    dom.btnRescrape.addEventListener('click', () => {
      if (state.isTabMode && typeof chrome !== 'undefined' && chrome.storage) {
        chrome.storage.local.get(STORAGE_KEY, (data) => {
          if (data && data[STORAGE_KEY]) {
            loadPayload(data[STORAGE_KEY]);
            showToast(tr('toastRefreshed'));
          } else {
            scrapeActiveTab({ silent: false });
          }
        });
      } else {
        scrapeActiveTab({ silent: false });
      }
    });

    dom.btnRetryEmpty.addEventListener('click', () => scrapeActiveTab({ silent: false }));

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
        const viewParam = encodeURIComponent(state.activeView);
        chrome.tabs.create({ url: chrome.runtime.getURL(`popup.html?mode=tab&view=${viewParam}`) });
      }
    });

    // Exams Tabs & Filters
    dom.tabDetail.addEventListener('click', () => switchTab('detail'));
    dom.tabStats.addEventListener('click', () => switchTab('stats'));
    dom.tabChart.addEventListener('click', () => switchTab('chart'));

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
      if (state.activeView === 'exams' && state.activeTab === 'chart' && state.allRows.length > 0) {
        renderChart();
      } else if (state.activeView === 'opinnot' && state.opinnotActiveTab === 'chart' && state.opinnotSubjects.length > 0) {
        renderOpinnotChart();
      }
    });

    dom.btnXlsx.addEventListener('click', handleExportXlsx);
    dom.btnCsv.addEventListener('click', handleExportCsv);
    dom.btnCopy.addEventListener('click', handleCopyTsv);

    // Opinnot topbar, tabs, bonuses, presets, What-if & chart controls
    dom.btnOpinnotRescrape.addEventListener('click', () => {
      if (state.isTabMode && typeof chrome !== 'undefined' && chrome.storage) {
        chrome.storage.local.get(window.WilmaOpinnot.OPINNOT_STORAGE_KEY, (data) => {
          const cached = data && data[window.WilmaOpinnot.OPINNOT_STORAGE_KEY];
          if (cached && Array.isArray(cached.subjects) && cached.subjects.length > 0) {
            loadOpinnotPayload(cached);
            showToast(tr('toastRefreshed'));
          } else {
            scrapeOpinnotActiveTab({ silent: false });
          }
        });
      } else {
        scrapeOpinnotActiveTab({ silent: false });
      }
    });
    dom.btnOpinnotRetry.addEventListener('click', () => scrapeOpinnotActiveTab({ silent: false }));
    dom.inputOpinnotHtmlFile.addEventListener('change', (e) => {
      handleOpinnotHtmlFile(e.target.files && e.target.files[0]);
      e.target.value = '';
    });
    dom.inputOpinnotHtmlEmpty.addEventListener('change', (e) => {
      handleOpinnotHtmlFile(e.target.files && e.target.files[0]);
      e.target.value = '';
    });

    dom.opinnotTabYh.addEventListener('click', () => switchOpinnotTab('yh'));
    dom.opinnotTabSubjects.addEventListener('click', () => switchOpinnotTab('subjects'));
    dom.opinnotTabChart.addEventListener('click', () => switchOpinnotTab('chart'));

    dom.btnOpinnotSimReset.addEventListener('click', () => {
      state.opinnotOverrides = {};
      renderOpinnotView();
      renderHomeCards();
    });

    dom.yhBonusGrad.addEventListener('change', (e) => {
      state.opinnotBonusGrad = e.target.checked;
      renderOpinnotYhteishaku();
    });
    dom.yhBonusFirst.addEventListener('change', (e) => {
      state.opinnotBonusFirstChoice = e.target.checked;
      renderOpinnotYhteishaku();
    });

    document.querySelectorAll('.yh-preset-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        applyOpinnotPreset(btn.dataset.preset);
      });
    });

    dom.btnOpChartAll.addEventListener('click', () => {
      state.opinnotChartSelected = new Set(
        state.opinnotSubjects.filter((s) => s.category !== 'other').map((s) => s.id)
      );
      renderOpinnotChartSidebar();
      renderOpinnotChart();
    });
    dom.btnOpChartLuku.addEventListener('click', () => {
      state.opinnotChartSelected = new Set(
        state.opinnotSubjects.filter((s) => s.category === 'lukuaine').map((s) => s.id)
      );
      renderOpinnotChartSidebar();
      renderOpinnotChart();
    });
    dom.btnOpChartTaito.addEventListener('click', () => {
      state.opinnotChartSelected = new Set(
        state.opinnotSubjects.filter((s) => s.category === 'taito').map((s) => s.id)
      );
      renderOpinnotChartSidebar();
      renderOpinnotChart();
    });
    dom.btnOpChartClear.addEventListener('click', () => {
      state.opinnotChartSelected = new Set();
      renderOpinnotChartSidebar();
      renderOpinnotChart();
    });
    dom.opChartFullScale.addEventListener('change', (e) => {
      state.opinnotChartFullScale = e.target.checked;
      renderOpinnotChart();
    });

    // Keep-Alive Sub-page controls & custom interval
    dom.kaPresetGroup.querySelectorAll('.ka-preset-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        saveKeepaliveInterval(Number(btn.dataset.minutes));
      });
    });
    dom.btnKaIntervalSave.addEventListener('click', () => {
      saveKeepaliveInterval(dom.kaIntervalInput.value);
    });
    dom.kaIntervalInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        saveKeepaliveInterval(dom.kaIntervalInput.value);
      }
    });
    dom.kaToggle.addEventListener('change', (e) => {
      const enabled = e.target.checked;
      if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
        chrome.runtime.sendMessage({ type: 'KEEPALIVE_SET_ENABLED', enabled }, (resp) => {
          if (chrome.runtime.lastError) return;
          if (resp && resp.state) {
            state.keepalive = window.WilmaKeepalive.normalizeState(resp.state);
            renderHomeCards();
            renderKeepaliveSubpage();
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
            renderHomeCards();
            renderKeepaliveSubpage();
          }
        });
      }
    });

    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.onChanged) {
      chrome.storage.onChanged.addListener((changes, areaName) => {
        if (areaName === 'local' && changes[window.WilmaKeepalive.STATE_STORAGE_KEY]) {
          const nextVal = changes[window.WilmaKeepalive.STATE_STORAGE_KEY].newValue;
          state.keepalive = window.WilmaKeepalive.normalizeState(nextVal || {});
          renderHomeCards();
          renderKeepaliveSubpage();
        }
      });
    }
  }

  function hydrateInitialStorage(cb) {
    const bannerKey = window.WilmaFortune.BANNER_STORAGE_KEY;
    const checkinKey = window.WilmaFortune.CHECKIN_STORAGE_KEY;
    const opinnotKey = window.WilmaOpinnot.OPINNOT_STORAGE_KEY;

    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      chrome.storage.local.get([STORAGE_KEY, bannerKey, checkinKey, opinnotKey], (data) => {
        const d = data || {};
        state.customBanner = typeof d[bannerKey] === 'string' ? d[bannerKey] : null;
        state.checkin = d[checkinKey] && typeof d[checkinKey] === 'object'
          ? d[checkinKey]
          : { lastCheckInDate: null, streak: 0 };

        renderBanner();
        renderCheckinPanel();

        if (d[STORAGE_KEY] && Array.isArray(d[STORAGE_KEY].rows) && d[STORAGE_KEY].rows.length > 0) {
          loadPayload(d[STORAGE_KEY]);
        } else {
          showEmptyState('noTableTitle', 'noTableDesc');
        }

        if (d[opinnotKey] && Array.isArray(d[opinnotKey].subjects) && d[opinnotKey].subjects.length > 0) {
          loadOpinnotPayload(d[opinnotKey]);
        } else {
          showOpinnotEmpty('opinnotNoTableTitle', 'opinnotNoTableDesc');
        }

        renderHomeCards();
        cb();
      });
      return;
    }

    try {
      state.customBanner = localStorage.getItem(bannerKey) || null;
      const rawCheckin = localStorage.getItem(checkinKey);
      if (rawCheckin) state.checkin = JSON.parse(rawCheckin);
    } catch (_e) {
      // ignore
    }
    renderBanner();
    renderCheckinPanel();
    showEmptyState('noEnvTitle', 'noEnvDesc');
    showOpinnotEmpty('opinnotNoTableTitle', 'opinnotNoTableDesc');
    renderHomeCards();
    cb();
  }

  function init() {
    cacheDom();
    bindEvents();

    const params = new URLSearchParams(window.location.search);
    state.isTabMode = params.get('mode') === 'tab';
    const requestedView = params.get('view');

    if (state.isTabMode) {
      document.body.classList.add('tab-mode');
      dom.btnOpenTab.classList.add('hidden');
    }

    loadSavedLang((lang) => {
      state.lang = lang;
      dom.langSelect.value = lang;
      applyStaticTranslations();
      loadKeepaliveState();

      hydrateInitialStorage(() => {
        if (state.isTabMode && (requestedView === 'exams' || requestedView === 'keepalive' || requestedView === 'opinnot')) {
          switchView(requestedView);
        } else {
          switchView('home');
        }

        if (!state.isTabMode) {
          scrapeActiveTab({ silent: true });
          scrapeOpinnotActiveTab({ silent: true });
        }
      });
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
