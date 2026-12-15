(function (root) {
  'use strict';

  function normalizeInlineText(str) {
    return String(str || '').replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
  }

  /**
   * Parse Finnish date strings like "To 8.10.2026" or "11.12.2026".
   */
  function parseDate(rawText, sortValueAttr) {
    const raw = normalizeInlineText(rawText);
    const match = raw.match(/(\d{1,2})\.(\d{1,2})\.(\d{4})/);
    if (match) {
      const day = Number(match[1]);
      const month = Number(match[2]);
      const year = Number(match[3]);
      const iso = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const timestamp = Date.UTC(year, month - 1, day);
      return { raw, iso, timestamp };
    }
    const fallbackSort = Number(sortValueAttr);
    return {
      raw,
      iso: raw,
      timestamp: Number.isFinite(fallbackSort) ? fallbackSort : 0
    };
  }

  /**
   * Parse "Koe" column text such as:
   * - "Kappaleet 1 ja 2 : Y_ET Y_ET03 : Elämänkatsomustieto"
   * - "Y_BI Y_BI03 : Biologia" (empty exam name)
   * - "Lukupassi 2: podcast : Y_SU2.b Y_SU203 : Suomi toisena kielenä ja kirjallisuus"
   */
  function parseKoe(rawText) {
    const normalized = normalizeInlineText(rawText);
    if (!normalized) {
      return { examName: '', courseCode: '', subject: '' };
    }
    const parts = normalized.split(/\s+:\s+/).map((p) => p.trim()).filter(Boolean);
    if (parts.length >= 3) {
      return {
        subject: parts[parts.length - 1],
        courseCode: parts[parts.length - 2],
        examName: parts.slice(0, -2).join(' : ')
      };
    }
    if (parts.length === 2) {
      return {
        examName: '',
        courseCode: parts[0],
        subject: parts[1]
      };
    }
    return {
      examName: '',
      courseCode: '',
      subject: parts[0]
    };
  }

  function parseLocaleNumber(str) {
    return Number(String(str).replace(',', '.').trim());
  }

  /**
   * Parse Wilma grade cell text without trusting data-sortvalue blindly.
   * Handles points ratios ("13 / 13", "11,75 / 13"), Finnish 4-10 grades
   * ("10+", "10-", "9½", "9,5", "9-", "9"), and verbal evaluations ("hyvä", "hyväksytty +").
   */
  function parseGrade(rawText) {
    const raw = normalizeInlineText(rawText);
    if (!raw) {
      return {
        raw: '',
        type: 'empty',
        numeric: null,
        pointsEarned: null,
        pointsMax: null,
        percentage: null,
        sortKey: -1
      };
    }

    // 1. Points ratio must be checked before school grade parsing
    const pointsMatch = raw.match(/^(\d+(?:[.,]\d+)?)\s*\/\s*(\d+(?:[.,]\d+)?)$/);
    if (pointsMatch) {
      const pointsEarned = parseLocaleNumber(pointsMatch[1]);
      const pointsMax = parseLocaleNumber(pointsMatch[2]);
      const percentage = pointsMax > 0 ? (pointsEarned / pointsMax) * 100 : null;
      return {
        raw,
        type: 'points',
        numeric: null,
        pointsEarned,
        pointsMax,
        percentage,
        sortKey: percentage !== null ? percentage : -1
      };
    }

    // 2. Finnish 4-10 school grade with +, -, or ½ modifier
    const modMatch = raw.match(/^(\d{1,2})\s*([+\-½])$/);
    if (modMatch) {
      const base = Number(modMatch[1]);
      if (base >= 4 && base <= 10) {
        const mod = modMatch[2];
        const delta = mod === '+' ? 0.25 : mod === '-' ? -0.25 : 0.5;
        const numeric = base + delta;
        return {
          raw,
          type: 'school',
          numeric,
          pointsEarned: null,
          pointsMax: null,
          percentage: null,
          sortKey: numeric * 100
        };
      }
    }

    // 3. Plain numeric Finnish 4-10 grade (integer or decimal with comma/dot)
    const numMatch = raw.match(/^(\d{1,2})(?:[.,](\d{1,2}))?$/);
    if (numMatch) {
      const numeric = parseLocaleNumber(raw);
      if (Number.isFinite(numeric) && numeric >= 4 && numeric <= 10.25) {
        return {
          raw,
          type: 'school',
          numeric,
          pointsEarned: null,
          pointsMax: null,
          percentage: null,
          sortKey: numeric * 100
        };
      }
    }

    // 4. Verbal evaluation ("hyvä", "hyväksytty +", etc.)
    return {
      raw,
      type: 'verbal',
      numeric: null,
      pointsEarned: null,
      pointsMax: null,
      percentage: null,
      sortKey: -0.5
    };
  }

  /**
   * Extract text content from an element while preserving <br> as newlines.
   */
  function extractTextWithBreaks(el) {
    if (!el) return '';
    const chunks = [];

    function walk(node) {
      if (!node) return;
      if (node.nodeType === 3) {
        chunks.push(node.nodeValue || '');
        return;
      }
      if (node.nodeType === 1) {
        const tag = String(node.tagName || '').toUpperCase();
        if (tag === 'BR') {
          chunks.push('\n');
          return;
        }
        const children = node.childNodes || [];
        for (let i = 0; i < children.length; i += 1) {
          walk(children[i]);
        }
        if (tag === 'P' || tag === 'DIV' || tag === 'LI') {
          chunks.push('\n');
        }
      }
    }

    walk(el);
    const lines = chunks
      .join('')
      .replace(/\u00a0/g, ' ')
      .split('\n')
      .map((line) => line.replace(/[ \t]+/g, ' ').trim());

    // Collapse 3+ consecutive newlines to at most 2, trim outer blank lines
    const collapsed = [];
    let emptyCount = 0;
    for (let i = 0; i < lines.length; i += 1) {
      if (lines[i] === '') {
        emptyCount += 1;
        if (collapsed.length > 0 && emptyCount <= 1) {
          collapsed.push('');
        }
      } else {
        emptyCount = 0;
        collapsed.push(lines[i]);
      }
    }
    while (collapsed.length > 0 && collapsed[collapsed.length - 1] === '') {
      collapsed.pop();
    }
    return collapsed.join('\n');
  }

  /**
   * Extract teacher full names from <a title="..."> and short codes from link text.
   */
  function extractTeachers(td) {
    if (!td) return { teacher: '', teacherCodes: '' };
    const links = td.querySelectorAll ? Array.from(td.querySelectorAll('a')) : [];
    if (links.length === 0) {
      const text = normalizeInlineText(td.textContent);
      return { teacher: text, teacherCodes: '' };
    }

    const names = [];
    const seenNames = new Set();
    const codes = [];
    const seenCodes = new Set();

    for (let i = 0; i < links.length; i += 1) {
      const a = links[i];
      const code = normalizeInlineText(a.textContent);
      const title = normalizeInlineText(a.getAttribute ? a.getAttribute('title') : '');
      const display = title || code;
      if (display && !seenNames.has(display)) {
        seenNames.add(display);
        names.push(display);
      }
      if (code && !seenCodes.has(code)) {
        seenCodes.add(code);
        codes.push(code);
      }
    }

    return {
      teacher: names.join(', '),
      teacherCodes: codes.join(', ')
    };
  }

  /**
   * Map column indices from table header texts (Finnish, Swedish, English),
   * falling back to standard Wilma 6-column order.
   */
  function detectColumnMap(table) {
    const fallback = { date: 0, teacher: 1, exam: 2, details: 3, grade: 4, comment: 5 };
    if (!table || !table.querySelectorAll) return fallback;

    let headers = Array.from(table.querySelectorAll('thead tr.tablesorter-headerRow th'));
    if (headers.length === 0) {
      headers = Array.from(table.querySelectorAll('thead tr:first-child th'));
    }
    if (headers.length === 0) return fallback;

    const map = {};
    for (let i = 0; i < headers.length; i += 1) {
      const text = normalizeInlineText(headers[i].textContent).toLowerCase();
      if (!text) continue;
      if (text.includes('lisätiedot') || text.includes('tilläggsuppgifter') || text.includes('additional') || text.includes('detail')) {
        if (map.details === undefined) map.details = i;
      } else if (text.includes('sanallinen') || text.includes('skriftlig') || text.includes('verbal') || text.includes('comment') || text.includes('arvio')) {
        if (map.comment === undefined) map.comment = i;
      } else if (text.includes('arvosana') || text.includes('vitsord') || text.includes('grade')) {
        if (map.grade === undefined) map.grade = i;
      } else if (text.includes('opettaja') || text.includes('lärare') || text.includes('teacher')) {
        if (map.teacher === undefined) map.teacher = i;
      } else if (text.includes('pvm') || text.includes('datum') || text.includes('date')) {
        if (map.date === undefined) map.date = i;
      } else if (text === 'koe' || text === 'prov' || text === 'exam' || text.startsWith('koe ') || text.startsWith('exam ')) {
        if (map.exam === undefined) map.exam = i;
      }
    }

    return {
      date: map.date !== undefined ? map.date : fallback.date,
      teacher: map.teacher !== undefined ? map.teacher : fallback.teacher,
      exam: map.exam !== undefined ? map.exam : fallback.exam,
      details: map.details !== undefined ? map.details : fallback.details,
      grade: map.grade !== undefined ? map.grade : fallback.grade,
      comment: map.comment !== undefined ? map.comment : fallback.comment
    };
  }

  function hasClass(el, cls) {
    if (!el) return false;
    if (el.classList && typeof el.classList.contains === 'function') {
      return el.classList.contains(cls);
    }
    const attr = el.getAttribute ? (el.getAttribute('class') || '') : '';
    return attr.split(/\s+/).includes(cls);
  }

  /**
   * Extract all exam rows and page metadata from a Document.
   */
  function extractFromDocument(doc) {
    if (!doc || !doc.querySelector) {
      return { ok: false, errorCode: 'NO_DOC', error: '无法访问页面文档对象。' };
    }

    const table =
      doc.querySelector('table#examtable') ||
      doc.querySelector('table.datatable') ||
      doc.querySelector('table.tablesorter');

    if (!table) {
      return {
        ok: false,
        errorCode: 'NO_TABLE',
        error: '当前页面未找到 Wilma 考试成绩表（#examtable）。请确认已在 Wilma 的 Kokeet（考试）页面。'
      };
    }

    const colMap = detectColumnMap(table);
    const tbody = table.querySelector('tbody') || table;
    const trList = Array.from(tbody.querySelectorAll('tr'));
    const rows = [];

    for (let i = 0; i < trList.length; i += 1) {
      const tr = trList[i];
      if (hasClass(tr, 'filter-row') || hasClass(tr, 'tablesorter-ignoreRow')) {
        continue;
      }
      const cells = Array.from(tr.querySelectorAll('td'));
      if (cells.length < 2) {
        continue;
      }

      const dateTd = cells[colMap.date];
      const teacherTd = cells[colMap.teacher];
      const examTd = cells[colMap.exam];
      const detailsTd = cells[colMap.details];
      const gradeTd = cells[colMap.grade];
      const commentTd = cells[colMap.comment];

      const dateInfo = parseDate(
        dateTd ? dateTd.textContent : '',
        dateTd && dateTd.getAttribute ? dateTd.getAttribute('data-sortvalue') : ''
      );
      const koeInfo = parseKoe(examTd ? examTd.textContent : '');
      const gradeInfo = parseGrade(gradeTd ? gradeTd.textContent : '');
      const teacherInfo = extractTeachers(teacherTd);
      const details = extractTextWithBreaks(detailsTd);
      const comment = extractTextWithBreaks(commentTd);

      const styleAttr = tr.getAttribute ? (tr.getAttribute('style') || '') : '';
      const visible = !hasClass(tr, 'filtered') && !/display\s*:\s*none/i.test(styleAttr);

      rows.push({
        id: rows.length + 1,
        dateRaw: dateInfo.raw,
        dateISO: dateInfo.iso,
        dateTimestamp: dateInfo.timestamp,
        subject: koeInfo.subject,
        courseCode: koeInfo.courseCode,
        examName: koeInfo.examName,
        gradeRaw: gradeInfo.raw,
        gradeType: gradeInfo.type,
        gradeNumeric: gradeInfo.numeric,
        pointsEarned: gradeInfo.pointsEarned,
        pointsMax: gradeInfo.pointsMax,
        pointsPct: gradeInfo.percentage,
        gradeSortKey: gradeInfo.sortKey,
        teacher: teacherInfo.teacher,
        teacherCodes: teacherInfo.teacherCodes,
        comment,
        details,
        hasGrade: gradeInfo.type !== 'empty',
        visible
      });
    }

    const firstInput = doc.querySelector('#date-first');
    const lastInput = doc.querySelector('#date-last');
    const dateFirst = firstInput ? (firstInput.value !== undefined ? String(firstInput.value) : (firstInput.getAttribute && firstInput.getAttribute('value')) || '') : '';
    const dateLast = lastInput ? (lastInput.value !== undefined ? String(lastInput.value) : (lastInput.getAttribute && lastInput.getAttribute('value')) || '') : '';

    return {
      ok: true,
      rows,
      meta: {
        dateFirst: normalizeInlineText(dateFirst),
        dateLast: normalizeInlineText(dateLast),
        pageTitle: doc.title ? normalizeInlineText(doc.title) : '',
        url: doc.location ? String(doc.location.href || '') : '',
        totalRows: rows.length,
        scrapedAt: new Date().toISOString()
      }
    };
  }

  function createEmptyBucket(subject) {
    return {
      subject,
      totalCount: 0,
      gradedCount: 0,
      schoolCount: 0,
      schoolSum: 0,
      maxGrade: null,
      minGrade: null,
      pointsCount: 0,
      pointsEarnedSum: 0,
      pointsMaxSum: 0,
      verbalCount: 0,
      ungradedCount: 0
    };
  }

  function accumulateRow(bucket, row) {
    bucket.totalCount += 1;
    if (row.hasGrade) {
      bucket.gradedCount += 1;
    } else {
      bucket.ungradedCount += 1;
    }

    if (row.gradeType === 'school' && typeof row.gradeNumeric === 'number') {
      bucket.schoolCount += 1;
      bucket.schoolSum += row.gradeNumeric;
      if (bucket.maxGrade === null || row.gradeNumeric > bucket.maxGrade) {
        bucket.maxGrade = row.gradeNumeric;
      }
      if (bucket.minGrade === null || row.gradeNumeric < bucket.minGrade) {
        bucket.minGrade = row.gradeNumeric;
      }
    } else if (row.gradeType === 'points' && typeof row.pointsEarned === 'number' && typeof row.pointsMax === 'number') {
      bucket.pointsCount += 1;
      bucket.pointsEarnedSum += row.pointsEarned;
      bucket.pointsMaxSum += row.pointsMax;
    } else if (row.gradeType === 'verbal') {
      bucket.verbalCount += 1;
    }
  }

  function finalizeBucket(bucket) {
    return {
      subject: bucket.subject,
      totalCount: bucket.totalCount,
      gradedCount: bucket.gradedCount,
      schoolCount: bucket.schoolCount,
      average: bucket.schoolCount > 0 ? bucket.schoolSum / bucket.schoolCount : null,
      maxGrade: bucket.maxGrade,
      minGrade: bucket.minGrade,
      pointsCount: bucket.pointsCount,
      pointsEarnedSum: bucket.pointsEarnedSum,
      pointsMaxSum: bucket.pointsMaxSum,
      pointsAvgPct: bucket.pointsMaxSum > 0 ? (bucket.pointsEarnedSum / bucket.pointsMaxSum) * 100 : null,
      verbalCount: bucket.verbalCount,
      ungradedCount: bucket.ungradedCount
    };
  }

  /**
   * Compute per-subject grade statistics sorted alphabetically (Finnish locale).
   */
  function computeSubjectStats(rows) {
    const map = new Map();
    const list = Array.isArray(rows) ? rows : [];
    for (let i = 0; i < list.length; i += 1) {
      const row = list[i];
      const subject = row.subject || '未分类科目';
      let bucket = map.get(subject);
      if (!bucket) {
        bucket = createEmptyBucket(subject);
        map.set(subject, bucket);
      }
      accumulateRow(bucket, row);
    }

    return Array.from(map.values())
      .map(finalizeBucket)
      .sort((a, b) => a.subject.localeCompare(b.subject, 'fi'));
  }

  /**
   * Compute aggregate statistics across all provided rows.
   */
  function computeOverallStats(rows) {
    const bucket = createEmptyBucket('总计 / 总体均分');
    const subjects = new Set();
    const list = Array.isArray(rows) ? rows : [];
    for (let i = 0; i < list.length; i += 1) {
      const row = list[i];
      subjects.add(row.subject || '未分类科目');
      accumulateRow(bucket, row);
    }
    const finalized = finalizeBucket(bucket);
    finalized.subjectCount = subjects.size;
    return finalized;
  }

  const api = {
    normalizeInlineText,
    parseDate,
    parseKoe,
    parseGrade,
    extractTextWithBreaks,
    extractTeachers,
    detectColumnMap,
    extractFromDocument,
    computeSubjectStats,
    computeOverallStats
  };

  root.WilmaParser = api;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
