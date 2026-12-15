(function (root) {
  'use strict';

  const encoder = new TextEncoder();

  // Precomputed IEEE 802.3 CRC-32 lookup table
  const CRC_TABLE = (function () {
    const table = new Uint32Array(256);
    for (let i = 0; i < 256; i += 1) {
      let c = i;
      for (let j = 0; j < 8; j += 1) {
        c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
      }
      table[i] = c >>> 0;
    }
    return table;
  })();

  function crc32(bytes) {
    let crc = 0xffffffff;
    for (let i = 0; i < bytes.length; i += 1) {
      crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
    }
    return (crc ^ 0xffffffff) >>> 0;
  }

  function escapeXml(value) {
    // Strip XML-invalid ASCII control chars except \t (0x09), \n (0x0A), \r (0x0D)
    return String(value == null ? '' : value)
      .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }

  /**
   * Convert 0-based column index to Excel column letters (A, B, ..., Z, AA, ...).
   */
  function colLetter(index) {
    let n = index + 1;
    let out = '';
    while (n > 0) {
      const rem = (n - 1) % 26;
      out = String.fromCharCode(65 + rem) + out;
      n = Math.floor((n - 1) / 26);
    }
    return out;
  }

  function cellRef(row1Based, col0Based) {
    return `${colLetter(col0Based)}${row1Based}`;
  }

  function makeStringCell(ref, value, styleId) {
    const text = String(value == null ? '' : value);
    const preserve = /^\s|\s$|\n/.test(text) ? ' xml:space="preserve"' : '';
    return `<c r="${ref}" t="inlineStr" s="${styleId}"><is><t${preserve}>${escapeXml(text)}</t></is></c>`;
  }

  function makeNumberCell(ref, num, styleId) {
    if (num === null || num === undefined || !Number.isFinite(num)) {
      return makeStringCell(ref, '', styleId);
    }
    return `<c r="${ref}" s="${styleId}"><v>${num}</v></c>`;
  }

  function buildColsXml(widths) {
    const parts = ['<cols>'];
    for (let i = 0; i < widths.length; i += 1) {
      parts.push(`<col min="${i + 1}" max="${i + 1}" width="${widths[i]}" customWidth="1"/>`);
    }
    parts.push('</cols>');
    return parts.join('');
  }

  function buildWorksheetXml({ headers, rowsXml, widths, autoFilter }) {
    const totalRows = rowsXml.length + 1;
    const lastCol = colLetter(headers.length - 1);
    const headerCells = headers
      .map((h, idx) => makeStringCell(cellRef(1, idx), h, 1))
      .join('');

    const parts = [
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
      '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">',
      `<dimension ref="A1:${lastCol}${totalRows}"/>`,
      '<sheetViews><sheetView workbookViewId="0">',
      '<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>',
      '</sheetView></sheetViews>',
      '<sheetFormatPr defaultRowHeight="20"/>',
      buildColsXml(widths),
      '<sheetData>',
      `<row r="1" ht="24" customHeight="1">${headerCells}</row>`,
      rowsXml.join(''),
      '</sheetData>',
      autoFilter ? `<autoFilter ref="A1:${lastCol}${totalRows}"/>` : '',
      '</worksheet>'
    ];
    return parts.join('');
  }

  const DEFAULT_DETAIL_HEADERS = ['Pvm', 'Oppiaine', 'Kurssikoodi', 'Koe', 'Arvosana', 'Numeerinen (4-10)', 'Opettaja', 'Sanallinen arvio', 'Lisätiedot'];
  const DEFAULT_STATS_HEADERS = ['Oppiaine', 'Kokeita', 'Arvioitu', 'Keskiarvo (4-10)', 'Ylin', 'Alin', 'Pistekokeet', 'Piste-%', 'Sanalliset'];

  function sanitizeSheetName(name, fallback) {
    const cleaned = String(name || fallback || 'Sheet')
      .replace(/[\\/?*\[\]:]/g, ' ')
      .trim()
      .slice(0, 31);
    return cleaned || fallback || 'Sheet';
  }

  function buildDetailSheetXml(detailRows, detailHeaders) {
    const headers = Array.isArray(detailHeaders) && detailHeaders.length === 9
      ? detailHeaders
      : DEFAULT_DETAIL_HEADERS;
    const widths = [14, 24, 18, 32, 13, 16, 24, 28, 48];
    const rowsXml = [];

    for (let i = 0; i < detailRows.length; i += 1) {
      const r = detailRows[i];
      const rowNum = i + 2;
      const cells = [
        makeStringCell(cellRef(rowNum, 0), r.dateISO || r.dateRaw || '', 6),
        makeStringCell(cellRef(rowNum, 1), r.subject || '', 2),
        makeStringCell(cellRef(rowNum, 2), r.courseCode || '', 2),
        makeStringCell(cellRef(rowNum, 3), r.examName || '', 2),
        makeStringCell(cellRef(rowNum, 4), r.gradeRaw || '', 6),
        r.gradeType === 'school' && typeof r.gradeNumeric === 'number'
          ? makeNumberCell(cellRef(rowNum, 5), r.gradeNumeric, 3)
          : makeStringCell(cellRef(rowNum, 5), '', 6),
        makeStringCell(cellRef(rowNum, 6), r.teacher || '', 2),
        makeStringCell(cellRef(rowNum, 7), r.comment || '', 2),
        makeStringCell(cellRef(rowNum, 8), r.details || '', 2)
      ];
      rowsXml.push(`<row r="${rowNum}">${cells.join('')}</row>`);
    }

    return buildWorksheetXml({ headers, rowsXml, widths, autoFilter: true });
  }

  function buildStatsSheetXml(subjectStats, overallStats, statsHeaders, overallLabel) {
    const headers = Array.isArray(statsHeaders) && statsHeaders.length === 9
      ? statsHeaders
      : DEFAULT_STATS_HEADERS;
    const widths = [28, 12, 12, 16, 11, 11, 15, 14, 13];
    const rowsXml = [];

    for (let i = 0; i < subjectStats.length; i += 1) {
      const s = subjectStats[i];
      const rowNum = i + 2;
      const cells = [
        makeStringCell(cellRef(rowNum, 0), s.subject, 2),
        makeNumberCell(cellRef(rowNum, 1), s.totalCount, 7),
        makeNumberCell(cellRef(rowNum, 2), s.gradedCount, 7),
        s.average !== null ? makeNumberCell(cellRef(rowNum, 3), s.average, 3) : makeStringCell(cellRef(rowNum, 3), '-', 6),
        s.maxGrade !== null ? makeNumberCell(cellRef(rowNum, 4), s.maxGrade, 3) : makeStringCell(cellRef(rowNum, 4), '-', 6),
        s.minGrade !== null ? makeNumberCell(cellRef(rowNum, 5), s.minGrade, 3) : makeStringCell(cellRef(rowNum, 5), '-', 6),
        makeNumberCell(cellRef(rowNum, 6), s.pointsCount, 7),
        s.pointsAvgPct !== null ? makeNumberCell(cellRef(rowNum, 7), s.pointsAvgPct / 100, 4) : makeStringCell(cellRef(rowNum, 7), '-', 6),
        makeNumberCell(cellRef(rowNum, 8), s.verbalCount, 7)
      ];
      rowsXml.push(`<row r="${rowNum}">${cells.join('')}</row>`);
    }

    if (overallStats) {
      const rowNum = subjectStats.length + 2;
      const cells = [
        makeStringCell(cellRef(rowNum, 0), overallLabel || overallStats.subject || 'Yhteensä / Keskiarvo', 5),
        makeNumberCell(cellRef(rowNum, 1), overallStats.totalCount, 8),
        makeNumberCell(cellRef(rowNum, 2), overallStats.gradedCount, 8),
        overallStats.average !== null ? makeNumberCell(cellRef(rowNum, 3), overallStats.average, 9) : makeStringCell(cellRef(rowNum, 3), '-', 5),
        overallStats.maxGrade !== null ? makeNumberCell(cellRef(rowNum, 4), overallStats.maxGrade, 9) : makeStringCell(cellRef(rowNum, 4), '-', 5),
        overallStats.minGrade !== null ? makeNumberCell(cellRef(rowNum, 5), overallStats.minGrade, 9) : makeStringCell(cellRef(rowNum, 5), '-', 5),
        makeNumberCell(cellRef(rowNum, 6), overallStats.pointsCount, 8),
        overallStats.pointsAvgPct !== null ? makeNumberCell(cellRef(rowNum, 7), overallStats.pointsAvgPct / 100, 10) : makeStringCell(cellRef(rowNum, 7), '-', 5),
        makeNumberCell(cellRef(rowNum, 8), overallStats.verbalCount, 8)
      ];
      rowsXml.push(`<row r="${rowNum}" ht="22" customHeight="1">${cells.join('')}</row>`);
    }

    return buildWorksheetXml({ headers, rowsXml, widths, autoFilter: false });
  }

  function buildStylesXml() {
    return [
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
      '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">',
      '<numFmts count="1">',
      '<numFmt numFmtId="164" formatCode="0.00"/>',
      '</numFmts>',
      '<fonts count="3">',
      '<font><sz val="10"/><name val="Calibri"/></font>',
      '<font><b/><sz val="10"/><color rgb="FF1E293B"/><name val="Calibri"/></font>',
      '<font><b/><sz val="10"/><color rgb="FF0F172A"/><name val="Calibri"/></font>',
      '</fonts>',
      '<fills count="4">',
      '<fill><patternFill patternType="none"/></fill>',
      '<fill><patternFill patternType="gray125"/></fill>',
      '<fill><patternFill patternType="solid"><fgColor rgb="FFE8EEF9"/><bgColor indexed="64"/></patternFill></fill>',
      '<fill><patternFill patternType="solid"><fgColor rgb="FFF1F5F9"/><bgColor indexed="64"/></patternFill></fill>',
      '</fills>',
      '<borders count="3">',
      '<border><left/><right/><top/><bottom/><diagonal/></border>',
      '<border><left/><right/><top/><bottom style="thin"><color rgb="FFCBD5E1"/></bottom><diagonal/></border>',
      '<border><left/><right/><top style="thin"><color rgb="FF94A3B8"/></top><bottom style="double"><color rgb="FF94A3B8"/></bottom><diagonal/></border>',
      '</borders>',
      '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>',
      '<cellXfs count="11">',
      // 0: default
      '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>',
      // 1: header
      '<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>',
      // 2: wrapped left-top text
      '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment horizontal="left" vertical="top" wrapText="1"/></xf>',
      // 3: decimal 0.00 centered
      '<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment horizontal="center" vertical="top"/></xf>',
      // 4: percentage 0.0% centered
      '<xf numFmtId="10" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment horizontal="center" vertical="top"/></xf>',
      // 5: summary text
      '<xf numFmtId="0" fontId="2" fillId="3" borderId="2" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>',
      // 6: centered text
      '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment horizontal="center" vertical="top"/></xf>',
      // 7: integer centered
      '<xf numFmtId="1" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment horizontal="center" vertical="top"/></xf>',
      // 8: summary integer
      '<xf numFmtId="1" fontId="2" fillId="3" borderId="2" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyNumberFormat="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>',
      // 9: summary decimal 0.00
      '<xf numFmtId="164" fontId="2" fillId="3" borderId="2" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyNumberFormat="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>',
      // 10: summary percentage 0.0%
      '<xf numFmtId="10" fontId="2" fillId="3" borderId="2" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyNumberFormat="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>',
      '</cellXfs>',
      '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>',
      '</styleSheet>'
    ].join('');
  }

  /**
   * Build an uncompressed (Store method 0) ZIP archive from [{ name, data }] entries.
   */
  function buildZip(entries) {
    const now = new Date();
    const dosTime =
      ((now.getHours() & 0x1f) << 11) |
      ((now.getMinutes() & 0x3f) << 5) |
      ((now.getSeconds() >> 1) & 0x1f);
    const dosDate =
      (((Math.max(1980, now.getFullYear()) - 1980) & 0x7f) << 9) |
      (((now.getMonth() + 1) & 0x0f) << 5) |
      (now.getDate() & 0x1f);

    const localParts = [];
    const centralParts = [];
    let offset = 0;

    for (let i = 0; i < entries.length; i += 1) {
      const nameBytes = encoder.encode(entries[i].name);
      const contentBytes = typeof entries[i].data === 'string' ? encoder.encode(entries[i].data) : entries[i].data;
      const crc = crc32(contentBytes);
      const size = contentBytes.length;

      // Local file header (30 bytes + filename)
      const localHeader = new Uint8Array(30 + nameBytes.length);
      const lv = new DataView(localHeader.buffer);
      lv.setUint32(0, 0x04034b50, true);
      lv.setUint16(4, 20, true); // version needed 2.0
      lv.setUint16(6, 0x0800, true); // UTF-8 filename flag
      lv.setUint16(8, 0, true); // compression: Store (0)
      lv.setUint16(10, dosTime, true);
      lv.setUint16(12, dosDate, true);
      lv.setUint32(14, crc, true);
      lv.setUint32(18, size, true);
      lv.setUint32(22, size, true);
      lv.setUint16(26, nameBytes.length, true);
      lv.setUint16(28, 0, true);
      localHeader.set(nameBytes, 30);

      localParts.push(localHeader, contentBytes);

      // Central directory header (46 bytes + filename)
      const centralHeader = new Uint8Array(46 + nameBytes.length);
      const cv = new DataView(centralHeader.buffer);
      cv.setUint32(0, 0x02014b50, true);
      cv.setUint16(4, 20, true); // version made by
      cv.setUint16(6, 20, true); // version needed
      cv.setUint16(8, 0x0800, true); // UTF-8 flag
      cv.setUint16(10, 0, true); // Store
      cv.setUint16(12, dosTime, true);
      cv.setUint16(14, dosDate, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, size, true);
      cv.setUint32(24, size, true);
      cv.setUint16(28, nameBytes.length, true);
      cv.setUint16(30, 0, true);
      cv.setUint16(32, 0, true);
      cv.setUint16(34, 0, true);
      cv.setUint16(36, 0, true);
      cv.setUint32(38, 0, true);
      cv.setUint32(42, offset, true);
      centralHeader.set(nameBytes, 46);

      centralParts.push(centralHeader);
      offset += localHeader.length + size;
    }

    const centralOffset = offset;
    let centralSize = 0;
    for (let i = 0; i < centralParts.length; i += 1) {
      centralSize += centralParts[i].length;
    }

    // End of central directory record (22 bytes)
    const eocd = new Uint8Array(22);
    const ev = new DataView(eocd.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(4, 0, true);
    ev.setUint16(6, 0, true);
    ev.setUint16(8, entries.length, true);
    ev.setUint16(10, entries.length, true);
    ev.setUint32(12, centralSize, true);
    ev.setUint32(16, centralOffset, true);
    ev.setUint16(20, 0, true);

    const totalLen = centralOffset + centralSize + eocd.length;
    const out = new Uint8Array(totalLen);
    let pos = 0;
    for (let i = 0; i < localParts.length; i += 1) {
      out.set(localParts[i], pos);
      pos += localParts[i].length;
    }
    for (let i = 0; i < centralParts.length; i += 1) {
      out.set(centralParts[i], pos);
      pos += centralParts[i].length;
    }
    out.set(eocd, pos);
    return out;
  }

  /**
   * Build a 2-sheet Excel (.xlsx) workbook Uint8Array.
   */
  function buildXlsxUint8Array({ detailRows, subjectStats, overallStats, labels }) {
    const lbl = labels || {};
    const detailSheetName = sanitizeSheetName(lbl.detailSheetName, 'Koetulokset');
    const statsSheetName = sanitizeSheetName(lbl.statsSheetName, 'Ainekohtaiset');

    const contentTypesXml = [
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">',
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>',
      '<Default Extension="xml" ContentType="application/xml"/>',
      '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>',
      '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>',
      '<Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>',
      '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>',
      '</Types>'
    ].join('');

    const rootRelsXml = [
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">',
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>',
      '</Relationships>'
    ].join('');

    const workbookXml = [
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
      '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">',
      '<sheets>',
      `<sheet name="${escapeXml(detailSheetName)}" sheetId="1" r:id="rId1"/>`,
      `<sheet name="${escapeXml(statsSheetName)}" sheetId="2" r:id="rId2"/>`,
      '</sheets>',
      '</workbook>'
    ].join('');

    const workbookRelsXml = [
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">',
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>',
      '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/>',
      '<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>',
      '</Relationships>'
    ].join('');

    const entries = [
      { name: '[Content_Types].xml', data: contentTypesXml },
      { name: '_rels/.rels', data: rootRelsXml },
      { name: 'xl/workbook.xml', data: workbookXml },
      { name: 'xl/_rels/workbook.xml.rels', data: workbookRelsXml },
      { name: 'xl/styles.xml', data: buildStylesXml() },
      { name: 'xl/worksheets/sheet1.xml', data: buildDetailSheetXml(detailRows || [], lbl.detailHeaders) },
      { name: 'xl/worksheets/sheet2.xml', data: buildStatsSheetXml(subjectStats || [], overallStats || null, lbl.statsHeaders, lbl.overallLabel) }
    ];

    return buildZip(entries);
  }

  const api = {
    buildXlsxUint8Array
  };

  root.WilmaXlsx = api;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
