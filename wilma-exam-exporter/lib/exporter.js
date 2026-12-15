(function (root) {
  'use strict';

  const DETAIL_HEADERS = [
    '日期',
    '科目',
    '课程代码',
    '考试名称',
    '成绩',
    '折算分(4-10)',
    '老师',
    '评语',
    '考试详情'
  ];

  const STATS_HEADERS = [
    '科目',
    '考试总数',
    '已出成绩',
    '4-10均分',
    '最高分',
    '最低分',
    '得分制测验数',
    '综合得分率',
    '文字评定数'
  ];

  function formatDecimal(val) {
    return typeof val === 'number' && Number.isFinite(val) ? val.toFixed(2) : '';
  }

  function formatPercent(val) {
    return typeof val === 'number' && Number.isFinite(val) ? `${val.toFixed(1)}%` : '';
  }

  function rowsToDetailMatrix(rows) {
    const list = Array.isArray(rows) ? rows : [];
    return list.map((r) => [
      r.dateISO || r.dateRaw || '',
      r.subject || '',
      r.courseCode || '',
      r.examName || '',
      r.gradeRaw || '',
      r.gradeType === 'school' && typeof r.gradeNumeric === 'number' ? Number(r.gradeNumeric.toFixed(2)) : '',
      r.teacher || '',
      r.comment || '',
      r.details || ''
    ]);
  }

  function statsToSummaryMatrix(subjectStats, overallStats, overallLabel) {
    const list = Array.isArray(subjectStats) ? subjectStats : [];
    const matrix = list.map((s) => [
      s.subject,
      s.totalCount,
      s.gradedCount,
      formatDecimal(s.average),
      formatDecimal(s.maxGrade),
      formatDecimal(s.minGrade),
      s.pointsCount,
      formatPercent(s.pointsAvgPct),
      s.verbalCount
    ]);

    if (overallStats) {
      matrix.push([
        overallLabel || overallStats.subject || 'Yhteensä / Keskiarvo',
        overallStats.totalCount,
        overallStats.gradedCount,
        formatDecimal(overallStats.average),
        formatDecimal(overallStats.maxGrade),
        formatDecimal(overallStats.minGrade),
        overallStats.pointsCount,
        formatPercent(overallStats.pointsAvgPct),
        overallStats.verbalCount
      ]);
    }
    return matrix;
  }

  function escapeCsvField(value) {
    const str = String(value == null ? '' : value);
    if (/[",\r\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  }

  function buildCsv(headers, matrix) {
    const lines = [];
    lines.push(headers.map(escapeCsvField).join(','));
    for (let i = 0; i < matrix.length; i += 1) {
      lines.push(matrix[i].map(escapeCsvField).join(','));
    }
    return `\uFEFF${lines.join('\r\n')}`;
  }

  function escapeTsvField(value) {
    const str = String(value == null ? '' : value);
    if (/[\t\r\n"]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  }

  function buildTsv(headers, matrix) {
    const lines = [];
    lines.push(headers.map(escapeTsvField).join('\t'));
    for (let i = 0; i < matrix.length; i += 1) {
      lines.push(matrix[i].map(escapeTsvField).join('\t'));
    }
    return lines.join('\n');
  }

  function toIsoDateToken(fiDateStr) {
    const match = String(fiDateStr || '').match(/(\d{1,2})\.(\d{1,2})\.(\d{4})/);
    if (!match) return '';
    return `${match[3]}-${String(Number(match[2])).padStart(2, '0')}-${String(Number(match[1])).padStart(2, '0')}`;
  }

  function sanitizeFilenamePart(str) {
    return String(str || '').replace(/[\\/:*?"<>|\s]+/g, '-').replace(/^-+|-+$/g, '');
  }

  function buildFilename(meta, ext) {
    const cleanExt = String(ext || 'xlsx').replace(/^\./, '');
    const first = meta && meta.dateFirst ? toIsoDateToken(meta.dateFirst) : '';
    const last = meta && meta.dateLast ? toIsoDateToken(meta.dateLast) : '';

    let suffix = '';
    if (first && last) {
      suffix = `${first}_${last}`;
    } else if (first || last) {
      suffix = first || last;
    } else {
      const now = new Date();
      suffix = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    }

    const safeSuffix = sanitizeFilenamePart(suffix) || 'export';
    return `wilma-kokeet-${safeSuffix}.${cleanExt}`;
  }

  function triggerDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const api = {
    DETAIL_HEADERS,
    STATS_HEADERS,
    rowsToDetailMatrix,
    statsToSummaryMatrix,
    buildCsv,
    buildTsv,
    buildFilename,
    triggerDownload
  };

  root.WilmaExporter = api;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
