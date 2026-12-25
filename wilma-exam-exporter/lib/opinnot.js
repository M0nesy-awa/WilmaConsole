(function (root) {
  'use strict';

  const OPINNOT_STORAGE_KEY = 'latestWilmaOpinnot';

  function normText(str) {
    return String(str || '').replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
  }

  function parseSchoolGrade(raw) {
    const cleaned = normText(raw);
    if (!cleaned) return { raw: '', numeric: null, isPass: false };

    const modMatch = cleaned.match(/^(\d{1,2})\s*([+\-½])$/);
    if (modMatch) {
      const base = Number(modMatch[1]);
      if (base >= 4 && base <= 10) {
        const delta = modMatch[2] === '+' ? 0.25 : modMatch[2] === '-' ? -0.25 : 0.5;
        return { raw: cleaned, numeric: base + delta, isPass: false };
      }
    }

    const numMatch = cleaned.match(/^(\d{1,2})(?:[.,](\d{1,2}))?$/);
    if (numMatch) {
      const num = Number(cleaned.replace(',', '.'));
      if (Number.isFinite(num) && num >= 4 && num <= 10.25) {
        return { raw: cleaned, numeric: num, isPass: false };
      }
    }

    const isPass = /^(S|H|hyväksytty|godkänd|pass)$/i.test(cleaned);
    return { raw: cleaned, numeric: null, isPass };
  }

  /**
   * Extract stage number from Wilma course codes such as:
   * - Y_ET01 -> 1, Y_ET02 -> 2
   * - Y_SU201 -> 1, Y_SU202 -> 2 (avoids picking the "2" in SU2)
   * - Y_RUB101 -> 1, Y_ENA102 -> 2 (avoids picking the "1" in RUB1/ENA1)
   */
  function extractCourseStage(code, fallbackIndex) {
    const cleaned = normText(code);
    if (cleaned) {
      const zeroStage = cleaned.match(/0([1-9])$/);
      if (zeroStage) {
        return Number(zeroStage[1]);
      }
      const tailMatch = cleaned.match(/(?:^|[^0-9])(\d{1,2})$/);
      if (tailMatch) {
        const n = Number(tailMatch[1]);
        if (n >= 1 && n <= 20) {
          return n;
        }
      }
    }
    return (typeof fallbackIndex === 'number' ? fallbackIndex : 0) + 1;
  }

  function formatStageLabel(stage) {
    const n = Number(stage);
    if (!Number.isFinite(n) || n <= 0) return String(stage || '');
    return String(Math.floor(n)).padStart(2, '0');
  }

  const GROUP_LUKU_RE = /(äidinkieli|modersmål|mother tongue|toinen kotimainen|andra inhemska|second national|vieraat kielet|främmande språk|foreign language)/i;
  const OTHER_RE = /(käyttäytyminen|uppförande|conduct|behavior|behaviour|oppilaanohjaus|elevhandledning|guidance|ohjaus)/i;
  const TAITO_RE = /^(musiikki|musik|music|kuvataide|bildkonst|visual art|art|käsityö|slöjd|craft|crafts|liikunta|gymnastik|physical education|kotitalous|huslig ekonomi|home economics)(?:\s|$|[,(:\-])/i;
  const OPTIONAL_RE = /(valinnainen|valinnaisaine|valfri|optional|elective)/i;
  const OPTIONAL_LANG_RE = /\b(a2|b2)\b/i;
  const LUMA_RE = /(matematiikka|matematik|mathematics|math|fysiikka|fysik|physics|kemia|kemi|chemistry|biologia|biology)/i;
  const LANG_RE = /(suomi|äidinkieli|finska|finnish|ruotsi|svenska|swedish|englanti|engelska|english|saksa|tyska|german|ranska|franska|french|espanja|spanska|spanish|venäjä|ryska|russian|kiina|kinesiska|chinese|saame|samiska|sami|italia|japani|korea|arabia)/i;
  const LUKU_SUBJECT_RE = /(suomi|äidinkieli|ruotsi|englanti|saksa|ranska|espanja|venäjä|kiina|saame|matematiikka|matematik|math|fysiikka|fysik|physics|kemia|kemi|chemistry|biologia|biology|maantieto|maantiede|geografi|geography|terveystieto|hälsokunskap|health education|uskonto|religion|elämänkatsomustieto|livsåskådningskunskap|ethics|historia|history|yhteiskuntaoppi|samhällslära|social studies)/i;

  function classifySubject(name, groupName, gradeNumeric) {
    const n = normText(name);
    const g = normText(groupName);

    if (OTHER_RE.test(n) || gradeNumeric === null) {
      return 'other';
    }
    if (OPTIONAL_RE.test(n)) {
      if (OPTIONAL_LANG_RE.test(n) || GROUP_LUKU_RE.test(g)) {
        return 'lukuaine';
      }
      return 'valinnainen';
    }
    if (TAITO_RE.test(n)) {
      return 'taito';
    }
    if (GROUP_LUKU_RE.test(g) || LUKU_SUBJECT_RE.test(n)) {
      return 'lukuaine';
    }
    return 'valinnainen';
  }

  function makeSlugId(str, index) {
    const base = normText(str)
      .toLowerCase()
      .replace(/[^a-z0-9äöå]+/g, '-')
      .replace(/^-+|-+$/g, '');
    return `${base || 'subj'}-${index + 1}`;
  }

  function getRowLevel(tr) {
    const cls = (tr && tr.getAttribute && tr.getAttribute('class')) || '';
    const match = cls.match(/\blevel(\d+)\b/i);
    return match ? Number(match[1]) : 1;
  }

  function extractCellCourseInfo(td) {
    if (!td) return { code: '', name: '' };
    const codeEl = td.querySelector ? td.querySelector('.secondary-text') : null;
    const code = codeEl ? normText(codeEl.textContent) : '';
    let name = normText(td.textContent);
    if (code && name.startsWith(code)) {
      name = normText(name.slice(code.length));
    }
    return { code, name };
  }

  function buildSubjectObject(node, groupName, idx) {
    const gradeInfo = parseSchoolGrade(node.gradeRaw);
    const category = classifySubject(node.name, groupName, gradeInfo.numeric);
    const isLuma = category !== 'other' && LUMA_RE.test(node.name);
    const isLanguage = category !== 'other' && (GROUP_LUKU_RE.test(groupName) || LANG_RE.test(node.name));

    const courses = (node.children || []).map((child, cIdx) => {
      const cGrade = parseSchoolGrade(child.gradeRaw);
      const stage = extractCourseStage(child.code, cIdx);
      return {
        code: child.code || '',
        name: child.name || node.name,
        stage,
        stageLabel: formatStageLabel(stage),
        gradeRaw: cGrade.raw,
        gradeNumeric: cGrade.numeric,
        gradeLabel: child.gradeLabel || '',
        isPass: cGrade.isPass
      };
    });

    return {
      id: makeSlugId(node.name, idx),
      name: node.name,
      groupName: groupName || '',
      category,
      isLuma,
      isLanguage,
      gradeRaw: gradeInfo.raw,
      gradeNumeric: gradeInfo.numeric,
      gradeLabel: node.gradeLabel || '',
      isPass: gradeInfo.isPass,
      courses
    };
  }

  /**
   * Parse Wilma Opinnot (#gradebook) HTML table into normalized subjects and stage courses.
   * Includes collapsed (display: none) rows so the user does not need to expand all first.
   */
  function extractOpinnotFromDocument(doc) {
    if (!doc || !doc.querySelector) {
      return { ok: false, errorCode: 'NO_DOC' };
    }

    const table = doc.querySelector('table#gradebook');
    if (!table) {
      return { ok: false, errorCode: 'NO_GRADEBOOK' };
    }

    const tbody = table.querySelector('tbody') || table;
    const rows = Array.from(tbody.querySelectorAll('tr'));
    const tree = [];
    const stack = []; // stack of nodes by depth (index 0 = level1, 1 = level2, ...)

    for (let i = 0; i < rows.length; i += 1) {
      const tr = rows[i];
      const cells = Array.from(tr.querySelectorAll('td'));
      if (cells.length < 2) continue;

      const level = getRowLevel(tr);
      const { code, name } = extractCellCourseInfo(cells[0]);
      if (!name) continue;

      const gradeRaw = normText(cells[1] ? cells[1].textContent : '');
      const gradeLabel = normText(cells[2] ? cells[2].textContent : '');

      const node = {
        level,
        code,
        name,
        gradeRaw,
        gradeLabel,
        children: []
      };

      const depth = Math.max(0, level - 1);
      if (depth === 0) {
        tree.push(node);
        stack.length = 1;
        stack[0] = node;
      } else {
        const parent = stack[depth - 1] || stack[stack.length - 1];
        if (parent) {
          parent.children.push(node);
          stack.length = depth + 1;
          stack[depth] = node;
        } else {
          tree.push(node);
          stack.length = 1;
          stack[0] = node;
        }
      }
    }

    const subjects = [];
    for (let i = 0; i < tree.length; i += 1) {
      const top = tree[i];
      const hasGrandchildren = top.children.some((c) => c.children && c.children.length > 0);
      const topGrade = parseSchoolGrade(top.gradeRaw);

      if (hasGrandchildren || (topGrade.numeric === null && !topGrade.isPass && top.children.length > 0 && !top.children[0].code)) {
        // 3-level category group (e.g., Äidinkieli ja kirjallisuus -> Suomi toisena kielenä -> Y_SU201, Y_SU202)
        for (let j = 0; j < top.children.length; j += 1) {
          subjects.push(buildSubjectObject(top.children[j], top.name, subjects.length));
        }
      } else {
        // 2-level or 1-level subject (e.g., Matematiikka -> Y_MA01, Y_MA02)
        subjects.push(buildSubjectObject(top, '', subjects.length));
      }
    }

    return {
      ok: true,
      subjects,
      meta: {
        pageTitle: doc.title ? normText(doc.title) : '',
        url: doc.location ? String(doc.location.href || '') : '',
        totalSubjects: subjects.length,
        scrapedAt: new Date().toISOString()
      }
    };
  }

  function getEffectiveGrade(subject, overrides) {
    if (!subject || subject.gradeNumeric === null) {
      return null;
    }
    if (overrides && Object.prototype.hasOwnProperty.call(overrides, subject.id)) {
      const val = Number(overrides[subject.id]);
      if (Number.isFinite(val) && val >= 4 && val <= 10) {
        return val;
      }
    }
    return subject.gradeNumeric;
  }

  function mean(nums) {
    if (!nums || nums.length === 0) return null;
    let sum = 0;
    for (let i = 0; i < nums.length; i += 1) sum += nums[i];
    return sum / nums.length;
  }

  /**
   * Opintopolku vocational selection points for general school performance (1-16 pts).
   */
  function calcYleinenPoints(avg) {
    if (typeof avg !== 'number' || !Number.isFinite(avg) || avg < 5.5) return 0;
    if (avg >= 9.25) return 16;
    return Math.min(16, Math.floor((avg - 5.5) / 0.25 + 1e-9) + 1);
  }

  /**
   * Opintopolku vocational selection points for top 3 arts/skills subjects (1-8 pts).
   */
  function calcPainotettavatPoints(top3Avg) {
    if (typeof top3Avg !== 'number' || !Number.isFinite(top3Avg) || top3Avg < 6.0) return 0;
    if (top3Avg >= 9.5) return 8;
    return Math.min(8, Math.floor((top3Avg - 6.0) / 0.5 + 1e-9) + 1);
  }

  /**
   * Compute Yhteishaku averages and vocational points with optional What-if overrides.
   */
  function computeYhteishakuMetrics(subjects, options) {
    const list = Array.isArray(subjects) ? subjects : [];
    const opts = options || {};
    const overrides = opts.overrides || null;
    const includeGradBonus = Boolean(opts.includeGradBonus);
    const includeFirstChoiceBonus = Boolean(opts.includeFirstChoiceBonus);

    const lukuItems = [];
    const taitoItems = [];
    const allItems = [];
    const lumaGrades = [];
    const langGrades = [];

    for (let i = 0; i < list.length; i += 1) {
      const s = list[i];
      const g = getEffectiveGrade(s, overrides);
      if (g === null) continue;

      if (s.category === 'lukuaine') {
        lukuItems.push({ subject: s, grade: g });
        allItems.push({ subject: s, grade: g });
      } else if (s.category === 'taito') {
        taitoItems.push({ subject: s, grade: g });
        allItems.push({ subject: s, grade: g });
      }

      if (s.isLuma && s.category !== 'other') {
        lumaGrades.push(g);
      }
      if (s.isLanguage && s.category !== 'other') {
        langGrades.push(g);
      }
    }

    const lukuGrades = lukuItems.map((x) => x.grade);
    const allGrades = allItems.map((x) => x.grade);
    const taitoGrades = taitoItems.map((x) => x.grade);

    const taitoSorted = taitoItems.slice().sort((a, b) => b.grade - a.grade);
    const top3 = taitoSorted.slice(0, 3);
    const top3Grades = top3.map((x) => x.grade);

    const lukuAvg = mean(lukuGrades);
    const allAvg = mean(allGrades);
    const taitoAvg = mean(taitoGrades);
    const top3Avg = mean(top3Grades);

    const yleinenPoints = calcYleinenPoints(allAvg);
    const painotettavatPoints = calcPainotettavatPoints(top3Avg);
    const schoolPoints = yleinenPoints + painotettavatPoints;
    const gradBonus = includeGradBonus ? 6 : 0;
    const firstChoiceBonus = includeFirstChoiceBonus ? 2 : 0;

    return {
      lukuaine: {
        avg: lukuAvg,
        count: lukuGrades.length,
        sum: lukuGrades.reduce((a, b) => a + b, 0),
        subjects: lukuItems.map((x) => x.subject)
      },
      taito: {
        avg: taitoAvg,
        count: taitoGrades.length,
        top3Avg,
        top3Grades,
        top3Subjects: top3.map((x) => x.subject),
        subjects: taitoItems.map((x) => x.subject)
      },
      all: {
        avg: allAvg,
        count: allGrades.length,
        sum: allGrades.reduce((a, b) => a + b, 0),
        subjects: allItems.map((x) => x.subject)
      },
      luma: {
        avg: mean(lumaGrades),
        count: lumaGrades.length
      },
      languages: {
        avg: mean(langGrades),
        count: langGrades.length
      },
      ammatillinen: {
        yleinenPoints,
        painotettavatPoints,
        schoolPoints,
        gradBonus,
        firstChoiceBonus,
        totalPoints: schoolPoints + gradBonus + firstChoiceBonus
      }
    };
  }

  /**
   * Parse and sanitize a custom subject weight (non-negative number, default 1).
   * Supports decimal point or Finnish comma decimal (e.g. "1,5" -> 1.5).
   */
  function parseWeight(val) {
    if (val === null || val === undefined || val === '') return 1;
    let num;
    if (typeof val === 'string') {
      const trimmed = val.trim();
      if (!trimmed) return 1;
      num = Number(trimmed.replace(',', '.'));
    } else {
      num = Number(val);
    }
    if (!Number.isFinite(num) || num < 0) return 1;
    const clamped = Math.min(100, num);
    return Math.round(clamped * 1000) / 1000;
  }

  /**
   * Compute custom weighted average over included subjects with arbitrary weights.
   */
  function computeWeightedAverage(subjects, includedIds, weightsMap, overrides) {
    const list = Array.isArray(subjects) ? subjects : [];
    const includedSet = includedIds instanceof Set
      ? includedIds
      : new Set(Array.isArray(includedIds) ? includedIds : []);
    const weights = weightsMap || {};

    let weightedSum = 0;
    let totalWeight = 0;
    let subjectCount = 0;

    for (let i = 0; i < list.length; i += 1) {
      const s = list[i];
      if (!includedSet.has(s.id)) continue;
      const g = getEffectiveGrade(s, overrides);
      if (g === null) continue;
      const w = parseWeight(weights[s.id]);
      if (w <= 0) continue;
      weightedSum += g * w;
      totalWeight += w;
      subjectCount += 1;
    }

    const roundedWeight = Math.round(totalWeight * 1000) / 1000;
    return {
      avg: roundedWeight > 0 ? weightedSum / roundedWeight : null,
      subjectCount,
      totalWeight: roundedWeight
    };
  }

  const api = {
    OPINNOT_STORAGE_KEY,
    parseSchoolGrade,
    extractCourseStage,
    formatStageLabel,
    classifySubject,
    extractOpinnotFromDocument,
    getEffectiveGrade,
    calcYleinenPoints,
    calcPainotettavatPoints,
    computeYhteishakuMetrics,
    parseWeight,
    computeWeightedAverage
  };

  root.WilmaOpinnot = api;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
