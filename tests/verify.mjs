import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

const i18n = require(path.join(rootDir, 'wilma-exam-exporter', 'lib', 'i18n.js'));
const keepalive = require(path.join(rootDir, 'wilma-exam-exporter', 'lib', 'keepalive.js'));
const parser = require(path.join(rootDir, 'wilma-exam-exporter', 'lib', 'parser.js'));
const chart = require(path.join(rootDir, 'wilma-exam-exporter', 'lib', 'chart.js'));
const xlsx = require(path.join(rootDir, 'wilma-exam-exporter', 'lib', 'xlsx.js'));
const exporter = require(path.join(rootDir, 'wilma-exam-exporter', 'lib', 'exporter.js'));

// Lightweight HTML DOM builder tailored for Wilma exam table verification
function decodeEntities(str) {
  return String(str)
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, '\u00a0');
}

function parseAttributes(attrStr) {
  const attrs = {};
  const re = /([a-zA-Z0-9_-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g;
  let m;
  while ((m = re.exec(attrStr)) !== null) {
    attrs[m[1].toLowerCase()] = decodeEntities(m[2] ?? m[3] ?? m[4] ?? '');
  }
  return attrs;
}

class MockNode {
  constructor(nodeType, tagName, attrs, nodeValue) {
    this.nodeType = nodeType;
    this.tagName = tagName ? tagName.toUpperCase() : '';
    this.attrs = attrs || {};
    this.nodeValue = nodeValue || '';
    this.childNodes = [];
  }

  get textContent() {
    if (this.nodeType === 3) return this.nodeValue;
    return this.childNodes.map((c) => c.textContent).join('');
  }

  getAttribute(name) {
    const key = String(name).toLowerCase();
    return Object.prototype.hasOwnProperty.call(this.attrs, key) ? this.attrs[key] : null;
  }

  get value() {
    return this.attrs.value;
  }

  matchesSingle(sel) {
    if (this.nodeType !== 1) return false;
    let rest = sel.trim();
    const idMatch = rest.match(/#([a-zA-Z0-9_-]+)/);
    if (idMatch) {
      if (this.attrs.id !== idMatch[1]) return false;
      rest = rest.replace(idMatch[0], '');
    }
    const classMatches = [...rest.matchAll(/\.([a-zA-Z0-9_-]+)/g)];
    if (classMatches.length > 0) {
      const classes = (this.attrs.class || '').split(/\s+/).filter(Boolean);
      for (const cm of classMatches) {
        if (!classes.includes(cm[1])) return false;
        rest = rest.replace(cm[0], '');
      }
    }
    const pseudo = rest.includes(':first-child');
    if (pseudo) {
      rest = rest.replace(':first-child', '');
    }
    const tag = rest.trim().toUpperCase();
    if (tag && this.tagName !== tag) return false;
    return true;
  }

  querySelectorAll(selector) {
    const parts = selector.trim().split(/\s+/);
    let current = [this];
    for (const part of parts) {
      const next = [];
      const walk = (node, firstOnly) => {
        for (const child of node.childNodes) {
          if (child.nodeType === 1) {
            if (child.matchesSingle(part)) {
              next.push(child);
              if (firstOnly) continue;
            }
            walk(child, firstOnly);
          }
        }
      };
      for (const base of current) {
        walk(base, false);
      }
      current = part.includes(':first-child') && next.length > 0 ? [next[0]] : next;
    }
    return current;
  }

  querySelector(selector) {
    return this.querySelectorAll(selector)[0] || null;
  }
}

function buildMockDocument(html) {
  const root = new MockNode(1, 'DOCUMENT', {}, '');
  const stack = [root];
  const voidTags = new Set(['INPUT', 'BR', 'HR', 'IMG', 'META', 'LINK']);
  const tokenRe = /<(\/?)([a-zA-Z0-9]+)([^>]*?)(\/?)>|([^<]+)/g;
  let m;
  while ((m = tokenRe.exec(html)) !== null) {
    const parent = stack[stack.length - 1];
    if (m[5] !== undefined) {
      parent.childNodes.push(new MockNode(3, '', null, decodeEntities(m[5])));
      continue;
    }
    const isClose = m[1] === '/';
    const tag = m[2].toUpperCase();
    const selfClosing = m[4] === '/' || voidTags.has(tag);
    if (isClose) {
      for (let i = stack.length - 1; i > 0; i -= 1) {
        if (stack[i].tagName === tag) {
          stack.length = i;
          break;
        }
      }
    } else {
      const el = new MockNode(1, tag, parseAttributes(m[3] || ''), '');
      parent.childNodes.push(el);
      if (!selfClosing) {
        stack.push(el);
      }
    }
  }
  root.title = 'Wilma - Kokeet';
  root.location = { href: 'file:///wilma/kokeet.html' };
  return root;
}

const SAMPLE_HTML = `
<div class="panel tab-content">
  <div class="panel-body">
    <form method="get" action="/exams/calendar/past">
      <input type="text" name="first" id="date-first" value="13.8.2026">
      <input type="text" id="date-last" name="last" value="15.12.2026">
    </form>
    <table id="examtable" class="table datatable tablesorter">
      <thead>
        <tr class="tablesorter-headerRow">
          <th>Pvm</th>
          <th>Opettaja</th>
          <th>Koe</th>
          <th>Kokeen lisätiedot</th>
          <th>Arvosana</th>
          <th>Sanallinen arvio</th>
        </tr>
        <tr class="filter-row tablesorter-ignoreRow">
          <td><input type="text"></td><td><input type="text"></td><td><input type="text"></td>
          <td><input type="text"></td><td><input type="text"></td><td><input type="text"></td>
        </tr>
      </thead>
      <tbody>
        <tr role="row">
          <td data-sortvalue="46303">To 8.10.2026</td>
          <td><a href="/profiles/teachers/1" title="Maija Meikäläinen">MAIMEI</a></td>
          <td>Kappaleet 1 ja 2 : Y_HI Y_HI03 : Historia</td>
          <td>Essee arvioitavana tuntityönä.</td>
          <td data-sortvalue="875">9-</td>
          <td>Loistavaa pohdintaa!</td>
        </tr>
        <tr role="row">
          <td data-sortvalue="46358">Ke 2.12.2026</td>
          <td><a href="/profiles/teachers/1" title="Maija Meikäläinen">MAIMEI</a></td>
          <td>Jakso 2: Toinen maailmansota : Y_HI Y_HI03 : Historia</td>
          <td>Luvut 5-8<br>s. 36-65</td>
          <td data-sortvalue="975">10-</td>
          <td></td>
        </tr>
        <tr role="row">
          <td data-sortvalue="46349">Ma 23.11.2026</td>
          <td><a href="/profiles/teachers/2" title="Olli Opettaja">OLLOPE</a>, <a href="/profiles/teachers/3" title="Kaisa Kouluttaja">KAIKOU</a></td>
          <td>Y_BI Y_BI03 : Biologia</td>
          <td>Koekappaleet: 3, 4, 9</td>
          <td data-sortvalue="925">9+</td>
          <td></td>
        </tr>
        <tr role="row">
          <td data-sortvalue="46318">Pe 23.10.2026</td>
          <td><a href="/profiles/teachers/2" title="Olli Opettaja">OLLOPE</a></td>
          <td>Metsäekosysteemi : Y_BI Y_BI03 : Biologia</td>
          <td>Kappaleet 2, 5, 6</td>
          <td data-sortvalue="950">9,5</td>
          <td></td>
        </tr>
        <tr role="row">
          <td data-sortvalue="46365">Ke 9.12.2026</td>
          <td><a href="/profiles/teachers/4" title="Teppo Testaaja">TEPTE</a></td>
          <td>Testi (pistari 2) : Y_FY Y_FY03 : Fysiikka</td>
          <td>Lämpöenergia</td>
          <td data-sortvalue="1300">13 / 13</td>
          <td></td>
        </tr>
        <tr role="row">
          <td data-sortvalue="46283">Pe 18.9.2026</td>
          <td><a href="/profiles/teachers/4" title="Teppo Testaaja">TEPTE</a></td>
          <td>Pistari 1 : Y_FY Y_FY03 : Fysiikka</td>
          <td></td>
          <td data-sortvalue="1175">11,75 / 13</td>
          <td></td>
        </tr>
        <tr role="row">
          <td data-sortvalue="46339">Pe 13.11.2026</td>
          <td><a href="/profiles/teachers/4" title="Teppo Testaaja">TEPTE</a></td>
          <td>Koe 2 : Y_FY Y_FY03 : Fysiikka</td>
          <td>Mekaniikka<br>- Liike ja työ<br>- Voima</td>
          <td data-sortvalue="1025">10+</td>
          <td></td>
        </tr>
        <tr role="row">
          <td data-sortvalue="46302">Ke 7.10.2026</td>
          <td><a href="/profiles/teachers/4" title="Teppo Testaaja">TEPTE</a></td>
          <td>Koe 1 : Y_FY Y_FY03 : Fysiikka</td>
          <td>Newtonin lait</td>
          <td data-sortvalue="1000">10</td>
          <td></td>
        </tr>
        <tr role="row">
          <td data-sortvalue="46336">Ti 10.11.2026</td>
          <td><a href="/profiles/teachers/5" title="Liisa Lukija">LIILUK</a></td>
          <td>Unit 1 &amp; 2 : Y_ENA1 Y_ENA103 : Englanti, A1</td>
          <td>Sanasto s. 6-7<br>- Kielioppi</td>
          <td data-sortvalue="950">9½</td>
          <td></td>
        </tr>
        <tr role="row">
          <td data-sortvalue="46338">To 12.11.2026</td>
          <td><a href="/profiles/teachers/6" title="Sari Suomenopettaja">SARSUM</a></td>
          <td>Vastamainospaja : Y_SU2.b Y_SU203 : Suomi toisena kielenä ja kirjallisuus</td>
          <td>Arviointi asteikolla tyydyttävä - hyvä - kiitettävä.</td>
          <td data-sortvalue="-100">hyvä</td>
          <td></td>
        </tr>
        <tr role="row">
          <td data-sortvalue="46275">To 10.9.2026</td>
          <td><a href="/profiles/teachers/6" title="Sari Suomenopettaja">SARSUM</a></td>
          <td>Lukupassi 1: kirjavinkkaus : Y_SU2.b Y_SU203 : Suomi toisena kielenä ja kirjallisuus</td>
          <td>Arviointi: hyväksytty - hylätty</td>
          <td data-sortvalue="-100">hyväksytty +</td>
          <td>Hyvää työtä!</td>
        </tr>
        <tr role="row">
          <td data-sortvalue="46324">To 29.10.2026</td>
          <td><a href="/profiles/teachers/6" title="Sari Suomenopettaja">SARSUM</a></td>
          <td>Lukupassi 2: podcast : Y_SU2.b Y_SU203 : Suomi toisena kielenä ja kirjallisuus</td>
          <td>Julkaistaan myöhemmin</td>
          <td data-sortvalue=""></td>
          <td></td>
        </tr>
      </tbody>
    </table>
  </div>
</div>
`;

const doc = buildMockDocument(SAMPLE_HTML);

const extracted = parser.extractFromDocument(doc);
assert.equal(extracted.ok, true, 'extractFromDocument should succeed');
assert.equal(extracted.rows.length, 12, 'Expected 12 exam rows from synthetic fixture');
assert.equal(extracted.meta.dateFirst, '13.8.2026');
assert.equal(extracted.meta.dateLast, '15.12.2026');

// Check Row 1
const row1 = extracted.rows[0];
assert.equal(row1.dateRaw, 'To 8.10.2026');
assert.equal(row1.dateISO, '2026-10-08');
assert.equal(row1.teacher, 'Maija Meikäläinen');
assert.equal(row1.teacherCodes, 'MAIMEI');
assert.equal(row1.subject, 'Historia');
assert.equal(row1.courseCode, 'Y_HI Y_HI03');
assert.equal(row1.examName, 'Kappaleet 1 ja 2');
assert.equal(row1.gradeRaw, '9-');
assert.equal(row1.gradeType, 'school');
assert.equal(row1.gradeNumeric, 8.75);
assert.equal(row1.comment, 'Loistavaa pohdintaa!');

// Check empty exam name row: Y_BI Y_BI03 : Biologia & multiple teachers
const bioEmptyName = extracted.rows.find((r) => r.dateISO === '2026-11-23' && r.subject === 'Biologia');
assert.ok(bioEmptyName, 'Should find Biologia 23.11.2026 row');
assert.equal(bioEmptyName.examName, '');
assert.equal(bioEmptyName.courseCode, 'Y_BI Y_BI03');
assert.equal(bioEmptyName.teacher, 'Olli Opettaja, Kaisa Kouluttaja');
assert.equal(bioEmptyName.gradeRaw, '9+');
assert.equal(bioEmptyName.gradeNumeric, 9.25);

// Check colon inside exam name
const podcastRow = extracted.rows.find((r) => r.examName.includes('Lukupassi 2: podcast'));
assert.ok(podcastRow, 'Should preserve colon inside exam name');
assert.equal(podcastRow.subject, 'Suomi toisena kielenä ja kirjallisuus');
assert.equal(podcastRow.courseCode, 'Y_SU2.b Y_SU203');
assert.equal(podcastRow.hasGrade, false);
assert.equal(podcastRow.gradeType, 'empty');

const hist2Row = extracted.rows.find((r) => r.examName === 'Jakso 2: Toinen maailmansota');
assert.ok(hist2Row, 'Should parse Historia Jakso 2');
assert.equal(hist2Row.gradeRaw, '10-');
assert.equal(hist2Row.gradeNumeric, 9.75);

// Check grade variants
const halfRow = extracted.rows.find((r) => r.gradeRaw === '9½');
assert.ok(halfRow);
assert.equal(halfRow.gradeType, 'school');
assert.equal(halfRow.gradeNumeric, 9.5);

const commaRow = extracted.rows.find((r) => r.gradeRaw === '9,5');
assert.ok(commaRow);
assert.equal(commaRow.gradeType, 'school');
assert.equal(commaRow.gradeNumeric, 9.5);

const verbal1 = extracted.rows.find((r) => r.gradeRaw === 'hyvä');
assert.ok(verbal1);
assert.equal(verbal1.gradeType, 'verbal');
assert.equal(verbal1.gradeNumeric, null);

const verbal2 = extracted.rows.find((r) => r.gradeRaw === 'hyväksytty +');
assert.ok(verbal2);
assert.equal(verbal2.gradeType, 'verbal');

const pts1 = extracted.rows.find((r) => r.gradeRaw === '13 / 13');
assert.ok(pts1);
assert.equal(pts1.gradeType, 'points');
assert.equal(pts1.pointsEarned, 13);
assert.equal(pts1.pointsMax, 13);
assert.equal(pts1.pointsPct, 100);

const pts2 = extracted.rows.find((r) => r.gradeRaw === '11,75 / 13');
assert.ok(pts2);
assert.equal(pts2.gradeType, 'points');
assert.equal(pts2.pointsEarned, 11.75);
assert.equal(pts2.pointsMax, 13);
assert.ok(Math.abs(pts2.pointsPct - (11.75 / 13) * 100) < 1e-9);

// Check <br> multiline preservation
const engRow = extracted.rows.find((r) => r.dateISO === '2026-11-10' && r.subject === 'Englanti, A1');
assert.ok(engRow);
assert.ok(engRow.details.includes('\n- Kielioppi'), 'Multiline <br> details should preserve newlines');

// Check per-subject stats (especially Fysiikka with mixed school + points grades)
const subjectStats = parser.computeSubjectStats(extracted.rows);
const overallStats = parser.computeOverallStats(extracted.rows);
assert.equal(subjectStats.length, 5, 'Expected 5 unique subjects');

const fysiikka = subjectStats.find((s) => s.subject === 'Fysiikka');
assert.ok(fysiikka);
assert.equal(fysiikka.schoolCount, 2);
assert.ok(Math.abs(fysiikka.average - 10.125) < 1e-9, `Expected Fysiikka avg 10.125, got ${fysiikka.average}`);
assert.equal(fysiikka.pointsCount, 2);
assert.equal(fysiikka.pointsEarnedSum, 24.75);
assert.equal(fysiikka.pointsMaxSum, 26);
assert.ok(Math.abs(fysiikka.pointsAvgPct - (24.75 / 26) * 100) < 1e-9);

// Verify i18n module
assert.equal(i18n.DEFAULT_LANG, 'fi', 'Default language should be Finnish (fi)');
assert.deepEqual(i18n.SUPPORTED_LANGS, ['fi', 'en', 'zh']);
assert.equal(i18n.normalizeLang('unknown'), 'fi');
const fiKeys = Object.keys(i18n.TRANSLATIONS.fi).sort();
for (const lang of i18n.SUPPORTED_LANGS) {
  const keys = Object.keys(i18n.TRANSLATIONS[lang]).sort();
  assert.deepEqual(keys, fiKeys, `Translation keys mismatch for language: ${lang}`);
  const expLabels = i18n.getExportLabels(lang);
  assert.equal(expLabels.detailHeaders.length, 9);
  assert.equal(expLabels.statsHeaders.length, 9);
}
assert.equal(i18n.t('en', 'kpiAvgNote', { count: 7 }), 'Based on 7 exams (4–10)');

// Verify chart module
const { subjectList, colorMap } = chart.getSubjectGradeCounts(extracted.rows);
assert.equal(subjectList.length, 5);
const uniqueColors = new Set(subjectList.map((s) => colorMap[s]));
assert.equal(uniqueColors.size, 5, 'Each of the 5 subjects should receive a distinct color');

const allChartData = chart.prepareChartData(extracted.rows, new Set(subjectList), { fullScale: false });
assert.equal(allChartData.series.length, 4, '4 subjects have >= 1 numeric 4-10 school grade');
assert.equal(allChartData.totalPoints, 7, 'Expected 7 numeric 4-10 school grade points');
for (const s of allChartData.series) {
  for (let i = 1; i < s.points.length; i += 1) {
    assert.ok(s.points[i].dateTimestamp >= s.points[i - 1].dateTimestamp, `Points for ${s.subject} must be chronological`);
  }
}

const twoSubjData = chart.prepareChartData(extracted.rows, ['Biologia', 'Fysiikka'], { fullScale: true });
assert.equal(twoSubjData.series.length, 2);
assert.equal(twoSubjData.yMin, 4);
assert.equal(twoSubjData.yMax, 10.5);
const bioSeries = twoSubjData.series.find((s) => s.subject === 'Biologia');
const fySeries = twoSubjData.series.find((s) => s.subject === 'Fysiikka');
assert.equal(bioSeries.points.length, 2);
assert.equal(fySeries.points.length, 2);
const expectedTwoAvg = (9.25 + 9.5 + 10.25 + 10) / 4;
assert.ok(Math.abs(twoSubjData.overallAvg - expectedTwoAvg) < 1e-9);

const emptyChartData = chart.prepareChartData(extracted.rows, new Set(), {});
assert.equal(emptyChartData.series.length, 0);
assert.equal(emptyChartData.totalPoints, 0);

// Verify keep-alive module
assert.equal(keepalive.ALARM_NAME, 'wilma-keepalive');
assert.equal(keepalive.PERIOD_MINUTES, 10);
assert.equal(keepalive.extractWilmaOrigin('https://hel.inschool.fi/exams'), 'https://hel.inschool.fi');
assert.equal(keepalive.extractWilmaOrigin('https://sub.city.inschool.fi/overview'), 'https://sub.city.inschool.fi');
assert.equal(keepalive.extractWilmaOrigin('http://hel.inschool.fi/exams'), '');
assert.equal(keepalive.extractWilmaOrigin('https://evilinschool.fi/exams'), '');
assert.equal(keepalive.extractWilmaOrigin('https://example.com/'), '');
assert.equal(keepalive.extractWilmaOrigin('chrome://extensions'), '');

assert.deepEqual(
  keepalive.classifyWilmaResponse({
    status: 200,
    url: 'https://hel.inschool.fi/',
    bodyText: '<nav class="nav-menu"><a href="/logout">Kirjaudu ulos</a><input type="hidden" name="formkey" value="student:1:abc"></nav>'
  }),
  { loggedIn: true, reason: 'ok' }
);
assert.deepEqual(
  keepalive.classifyWilmaResponse({
    status: 200,
    url: 'https://hel.inschool.fi/login?expired=1',
    bodyText: '<a href="/overview">Overview</a>'
  }),
  { loggedIn: false, reason: 'redirected_login' }
);
assert.deepEqual(
  keepalive.classifyWilmaResponse({
    status: 200,
    url: 'https://sso.example.org/auth',
    bodyText: '<html><body>Login</body></html>'
  }),
  { loggedIn: false, reason: 'redirected_external' }
);
assert.deepEqual(
  keepalive.classifyWilmaResponse({
    status: 200,
    url: 'https://hel.inschool.fi/',
    bodyText: '<form action="/login" method="post"><input name="Login" type="text"><input name="Password" type="password"></form>'
  }),
  { loggedIn: false, reason: 'login_form_detected' }
);
assert.deepEqual(
  keepalive.classifyWilmaResponse({
    status: 200,
    url: 'https://hel.inschool.fi/',
    bodyText: '<html><body>Maintenance page</body></html>'
  }),
  { loggedIn: false, reason: 'missing_logged_in_marker' }
);
assert.deepEqual(
  keepalive.classifyWilmaResponse({
    status: 401,
    url: 'https://hel.inschool.fi/',
    bodyText: ''
  }),
  { loggedIn: false, reason: 'http_unauthorized' }
);

// Verify multi-instance keep-alive state aggregation & legacy migration
const migrated = keepalive.normalizeState({
  enabled: true,
  lastWilmaOrigin: 'https://omnia.inschool.fi',
  status: 'ok',
  reason: 'ok',
  lastPingAt: '2026-12-15T20:00:00.000Z',
  lastSuccessAt: '2026-12-15T20:00:00.000Z'
});
assert.equal(Object.keys(migrated.instances).length, 1);
assert.equal(migrated.instances['https://omnia.inschool.fi'].status, 'ok');
assert.equal(migrated.status, 'ok');

const multiOk = keepalive.computeAggregateState(true, {
  'https://omnia.inschool.fi': {
    origin: 'https://omnia.inschool.fi',
    status: 'ok',
    reason: 'ok',
    lastPingAt: '2026-12-15T20:10:00.000Z',
    lastSuccessAt: '2026-12-15T20:10:00.000Z'
  },
  'https://espoo.inschool.fi': {
    origin: 'https://espoo.inschool.fi',
    status: 'ok',
    reason: 'ok',
    lastPingAt: '2026-12-15T20:11:00.000Z',
    lastSuccessAt: '2026-12-15T20:11:00.000Z'
  }
});
assert.equal(multiOk.status, 'ok');
assert.equal(multiOk.lastPingAt, '2026-12-15T20:11:00.000Z');
assert.deepEqual(
  keepalive.sortInstances(multiOk.instances).map((x) => x.origin),
  ['https://espoo.inschool.fi', 'https://omnia.inschool.fi']
);

const multiOneExpired = keepalive.computeAggregateState(true, {
  'https://omnia.inschool.fi': {
    origin: 'https://omnia.inschool.fi',
    status: 'ok',
    reason: 'ok',
    lastPingAt: '2026-12-15T20:10:00.000Z',
    lastSuccessAt: '2026-12-15T20:10:00.000Z'
  },
  'https://espoo.inschool.fi': {
    origin: 'https://espoo.inschool.fi',
    status: 'expired',
    reason: 'redirected_login',
    lastPingAt: '2026-12-15T20:11:00.000Z',
    lastSuccessAt: null
  }
});
assert.equal(multiOneExpired.status, 'expired');

const emptyState = keepalive.computeAggregateState(true, {});
assert.equal(emptyState.status, 'no_instance');

// Verify CSV & TSV exports
const fiLabels = i18n.getExportLabels('fi');
const zhLabels = i18n.getExportLabels('zh');
const detailMatrix = exporter.rowsToDetailMatrix(extracted.rows);
const csv = exporter.buildCsv(fiLabels.detailHeaders, detailMatrix);
assert.ok(csv.startsWith('\uFEFF'), 'CSV should begin with UTF-8 BOM');
const tsv = exporter.buildTsv(fiLabels.detailHeaders, detailMatrix);
assert.ok(tsv.includes('Historia'));

const filename = exporter.buildFilename(extracted.meta, 'xlsx');
assert.equal(filename, 'wilma-kokeet-2026-08-13_2026-12-15.xlsx');

// Verify localized XLSX binary generation (default Finnish + Chinese)
const xlsxBytesFi = xlsx.buildXlsxUint8Array({
  detailRows: extracted.rows,
  subjectStats,
  overallStats,
  labels: fiLabels
});
assert.ok(xlsxBytesFi instanceof Uint8Array && xlsxBytesFi.length > 2000);
assert.equal(xlsxBytesFi[0], 0x50); // 'P'
assert.equal(xlsxBytesFi[1], 0x4b); // 'K'

const xlsxBytesZh = xlsx.buildXlsxUint8Array({
  detailRows: extracted.rows,
  subjectStats,
  overallStats,
  labels: zhLabels
});
assert.ok(xlsxBytesZh instanceof Uint8Array && xlsxBytesZh.length > 2000);

const outPath = process.argv[2];
if (outPath) {
  fs.writeFileSync(outPath, xlsxBytesFi);
}

console.log(
  `Verification OK: ${extracted.rows.length} rows, ${subjectStats.length} subjects, ` +
  `chartPoints=${allChartData.totalPoints} (${uniqueColors.size} colors), ` +
  `overall 4-10 avg=${overallStats.average.toFixed(2)}, Fysiikka avg=${fysiikka.average.toFixed(2)} ` +
  `(points ${fysiikka.pointsAvgPct.toFixed(1)}%), XLSX bytes=${xlsxBytesFi.length}`
);
