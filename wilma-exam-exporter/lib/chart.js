(function (root) {
  'use strict';

  const SUBJECT_PALETTE = [
    '#2563EB', // blue
    '#DC2626', // red
    '#059669', // emerald
    '#D97706', // amber
    '#7C3AED', // violet
    '#0891B2', // cyan
    '#DB2777', // pink
    '#4F46E5', // indigo
    '#65A30D', // lime
    '#EA580C', // orange
    '#0D9488', // teal
    '#9333EA'  // purple
  ];

  const SVG_NS = 'http://www.w3.org/2000/svg';

  function getSubjectColorMap(subjects) {
    const unique = Array.from(new Set((subjects || []).filter(Boolean)))
      .sort((a, b) => a.localeCompare(b, 'fi'));
    const map = {};
    for (let i = 0; i < unique.length; i += 1) {
      map[unique[i]] = SUBJECT_PALETTE[i % SUBJECT_PALETTE.length];
    }
    return map;
  }

  function getSubjectGradeCounts(rows) {
    const list = Array.isArray(rows) ? rows : [];
    const schoolCountBySubject = {};
    const subjectsSet = new Set();

    for (let i = 0; i < list.length; i += 1) {
      const r = list[i];
      const subject = r.subject || '';
      if (!subject) continue;
      subjectsSet.add(subject);
      if (schoolCountBySubject[subject] === undefined) {
        schoolCountBySubject[subject] = 0;
      }
      if (r.gradeType === 'school' && typeof r.gradeNumeric === 'number' && r.dateTimestamp > 0) {
        schoolCountBySubject[subject] += 1;
      }
    }

    const subjectList = Array.from(subjectsSet).sort((a, b) => a.localeCompare(b, 'fi'));
    const colorMap = getSubjectColorMap(subjectList);
    return { subjectList, schoolCountBySubject, colorMap };
  }

  function formatShortDate(ts, multiYear) {
    const d = new Date(ts);
    const day = d.getUTCDate();
    const month = d.getUTCMonth() + 1;
    if (multiYear) {
      const yy = String(d.getUTCFullYear()).slice(-2);
      return `${day}.${month}.${yy}`;
    }
    return `${day}.${month}.`;
  }

  function computeYTicks(minVal, maxVal, fullScale) {
    if (fullScale) {
      return {
        yMin: 4,
        yMax: 10.5,
        yTicks: [4, 5, 6, 7, 8, 9, 10]
      };
    }

    const yMax = 10.5;
    let yMin = Math.max(4, Math.floor((minVal - 0.5) * 2) / 2);
    if (yMin > 8) yMin = 8;
    const span = yMax - yMin;
    const step = span > 3.5 ? 1 : 0.5;

    if (step === 1) {
      yMin = Math.floor(yMin);
    }

    const yTicks = [];
    for (let v = yMin; v <= yMax + 1e-6; v += step) {
      const rounded = Math.round(v * 100) / 100;
      if (rounded <= 10.25 || rounded === 10.5) {
        yTicks.push(rounded);
      }
    }
    return { yMin, yMax, yTicks };
  }

  /**
   * Prepare series, bounds, and ticks for plotting 4-10 grades over time.
   */
  function prepareChartData(rows, selectedSubjects, options) {
    const list = Array.isArray(rows) ? rows : [];
    const selectedSet = selectedSubjects instanceof Set
      ? selectedSubjects
      : new Set(Array.isArray(selectedSubjects) ? selectedSubjects : []);
    const opts = options || {};
    const fullScale = Boolean(opts.fullScale);

    const { subjectList, colorMap } = getSubjectGradeCounts(list);
    const bySubject = new Map();

    let minTs = Infinity;
    let maxTs = -Infinity;
    let minGrade = Infinity;
    let maxGrade = -Infinity;
    let gradeSum = 0;
    let totalPoints = 0;

    for (let i = 0; i < list.length; i += 1) {
      const r = list[i];
      if (
        !r.subject ||
        !selectedSet.has(r.subject) ||
        r.gradeType !== 'school' ||
        typeof r.gradeNumeric !== 'number' ||
        !Number.isFinite(r.gradeNumeric) ||
        !(r.dateTimestamp > 0)
      ) {
        continue;
      }

      if (!bySubject.has(r.subject)) {
        bySubject.set(r.subject, []);
      }
      bySubject.get(r.subject).push({
        id: r.id,
        dateTimestamp: r.dateTimestamp,
        dateISO: r.dateISO || '',
        dateRaw: r.dateRaw || '',
        examName: r.examName || '',
        courseCode: r.courseCode || '',
        gradeRaw: r.gradeRaw || '',
        gradeNumeric: r.gradeNumeric,
        comment: r.comment || ''
      });

      if (r.dateTimestamp < minTs) minTs = r.dateTimestamp;
      if (r.dateTimestamp > maxTs) maxTs = r.dateTimestamp;
      if (r.gradeNumeric < minGrade) minGrade = r.gradeNumeric;
      if (r.gradeNumeric > maxGrade) maxGrade = r.gradeNumeric;
      gradeSum += r.gradeNumeric;
      totalPoints += 1;
    }

    const series = [];
    for (let i = 0; i < subjectList.length; i += 1) {
      const subj = subjectList[i];
      const pts = bySubject.get(subj);
      if (!pts || pts.length === 0) continue;
      pts.sort((a, b) => (a.dateTimestamp - b.dateTimestamp) || (a.id - b.id));
      series.push({
        subject: subj,
        color: colorMap[subj] || SUBJECT_PALETTE[i % SUBJECT_PALETTE.length],
        points: pts
      });
    }

    if (totalPoints === 0) {
      return {
        series: [],
        totalPoints: 0,
        overallAvg: null,
        minTs: 0,
        maxTs: 0,
        yMin: 4,
        yMax: 10.5,
        yTicks: [4, 5, 6, 7, 8, 9, 10],
        xTicks: []
      };
    }

    if (minTs === maxTs) {
      const oneDay = 86400000;
      minTs -= oneDay;
      maxTs += oneDay;
    }

    const multiYear = new Date(minTs).getUTCFullYear() !== new Date(maxTs).getUTCFullYear();
    const tickCount = 5;
    const xTicks = [];
    for (let i = 0; i < tickCount; i += 1) {
      const ts = minTs + ((maxTs - minTs) * i) / (tickCount - 1);
      xTicks.push({
        ts,
        label: formatShortDate(ts, multiYear)
      });
    }

    const { yMin, yMax, yTicks } = computeYTicks(minGrade, maxGrade, fullScale);

    return {
      series,
      totalPoints,
      overallAvg: gradeSum / totalPoints,
      minTs,
      maxTs,
      yMin,
      yMax,
      yTicks,
      xTicks
    };
  }

  function svgEl(tag, attrs) {
    const el = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      const keys = Object.keys(attrs);
      for (let i = 0; i < keys.length; i += 1) {
        el.setAttribute(keys[i], String(attrs[keys[i]]));
      }
    }
    return el;
  }

  function showPointTooltip(tooltipEl, containerEl, point, s, clientX, clientY, labels) {
    if (!tooltipEl || !containerEl) return;
    tooltipEl.textContent = '';

    const head = document.createElement('div');
    head.className = 'tt-head';
    const swatch = document.createElement('span');
    swatch.className = 'tt-swatch';
    swatch.style.backgroundColor = s.color;
    const subjSpan = document.createElement('strong');
    subjSpan.textContent = s.subject;
    head.appendChild(swatch);
    head.appendChild(subjSpan);
    tooltipEl.appendChild(head);

    if (point.examName) {
      const examDiv = document.createElement('div');
      examDiv.className = 'tt-exam';
      examDiv.textContent = point.examName;
      tooltipEl.appendChild(examDiv);
    }

    const metaDiv = document.createElement('div');
    metaDiv.className = 'tt-meta';
    const gradeLabel = labels && labels.gradeLabel ? labels.gradeLabel : 'Arvosana';
    const dateLabel = labels && labels.dateLabel ? labels.dateLabel : 'Pvm';
    const numSuffix = String(point.gradeRaw) !== String(point.gradeNumeric)
      ? ` (${point.gradeNumeric.toFixed(2)})`
      : '';
    metaDiv.textContent = `${dateLabel}: ${point.dateISO || point.dateRaw} · ${gradeLabel}: ${point.gradeRaw}${numSuffix}`;
    tooltipEl.appendChild(metaDiv);

    if (point.comment) {
      const commentDiv = document.createElement('div');
      commentDiv.className = 'tt-comment';
      commentDiv.textContent = point.comment;
      tooltipEl.appendChild(commentDiv);
    }

    tooltipEl.classList.remove('hidden');

    const rect = containerEl.getBoundingClientRect();
    const ttWidth = tooltipEl.offsetWidth || 200;
    const ttHeight = tooltipEl.offsetHeight || 72;
    let left = clientX - rect.left + 12;
    let top = clientY - rect.top - ttHeight - 10;

    if (left + ttWidth > rect.width - 8) {
      left = Math.max(8, clientX - rect.left - ttWidth - 12);
    }
    if (top < 6) {
      top = Math.min(rect.height - ttHeight - 6, clientY - rect.top + 14);
    }

    tooltipEl.style.left = `${Math.round(left)}px`;
    tooltipEl.style.top = `${Math.round(Math.max(6, top))}px`;
  }

  /**
   * Render an interactive responsive SVG line chart into containerEl.
   */
  function renderLineChart(containerEl, tooltipEl, chartData, labels) {
    if (!containerEl) return;
    containerEl.textContent = '';
    if (tooltipEl) tooltipEl.classList.add('hidden');

    if (!chartData || chartData.totalPoints === 0) {
      return;
    }

    const width = Math.max(360, containerEl.clientWidth || 540);
    const height = Math.max(220, containerEl.clientHeight || 295);
    const pad = { top: 18, right: 20, bottom: 30, left: 40 };
    const plotW = Math.max(100, width - pad.left - pad.right);
    const plotH = Math.max(80, height - pad.top - pad.bottom);

    const xScale = (ts) => {
      const span = chartData.maxTs - chartData.minTs;
      if (span <= 0) return pad.left + plotW / 2;
      return pad.left + ((ts - chartData.minTs) / span) * plotW;
    };

    const yScale = (val) => {
      const span = chartData.yMax - chartData.yMin;
      if (span <= 0) return pad.top + plotH / 2;
      return pad.top + ((chartData.yMax - val) / span) * plotH;
    };

    const svg = svgEl('svg', {
      width,
      height,
      viewBox: `0 0 ${width} ${height}`,
      class: 'chart-svg'
    });

    // Horizontal gridlines & Y ticks
    for (let i = 0; i < chartData.yTicks.length; i += 1) {
      const tick = chartData.yTicks[i];
      const y = yScale(tick);
      svg.appendChild(svgEl('line', {
        x1: pad.left,
        y1: y.toFixed(1),
        x2: pad.left + plotW,
        y2: y.toFixed(1),
        stroke: '#e2e8f0',
        'stroke-dasharray': tick % 1 === 0 ? 'none' : '3,3',
        'stroke-width': '1'
      }));
      const txt = svgEl('text', {
        x: pad.left - 7,
        y: (y + 3.5).toFixed(1),
        'text-anchor': 'end',
        fill: '#64748b',
        'font-size': '10.5'
      });
      txt.textContent = tick % 1 === 0 ? String(tick) : tick.toFixed(1);
      svg.appendChild(txt);
    }

    // Vertical gridlines & X ticks
    for (let i = 0; i < chartData.xTicks.length; i += 1) {
      const xt = chartData.xTicks[i];
      const x = xScale(xt.ts);
      svg.appendChild(svgEl('line', {
        x1: x.toFixed(1),
        y1: pad.top,
        x2: x.toFixed(1),
        y2: pad.top + plotH,
        stroke: '#f1f5f9',
        'stroke-width': '1'
      }));
      const anchor = i === 0 ? 'start' : i === chartData.xTicks.length - 1 ? 'end' : 'middle';
      const txt = svgEl('text', {
        x: x.toFixed(1),
        y: pad.top + plotH + 17,
        'text-anchor': anchor,
        fill: '#64748b',
        'font-size': '10.5'
      });
      txt.textContent = xt.label;
      svg.appendChild(txt);
    }

    // Axes border
    svg.appendChild(svgEl('line', {
      x1: pad.left,
      y1: pad.top,
      x2: pad.left,
      y2: pad.top + plotH,
      stroke: '#cbd5e1',
      'stroke-width': '1.2'
    }));
    svg.appendChild(svgEl('line', {
      x1: pad.left,
      y1: pad.top + plotH,
      x2: pad.left + plotW,
      y2: pad.top + plotH,
      stroke: '#cbd5e1',
      'stroke-width': '1.2'
    }));

    // Overall average reference line
    if (chartData.overallAvg !== null) {
      const avgY = yScale(chartData.overallAvg);
      svg.appendChild(svgEl('line', {
        x1: pad.left,
        y1: avgY.toFixed(1),
        x2: pad.left + plotW,
        y2: avgY.toFixed(1),
        stroke: '#475569',
        'stroke-dasharray': '5,4',
        'stroke-width': '1.2',
        opacity: '0.7'
      }));
      const avgText = labels && labels.avgText ? labels.avgText : `Ka. ${chartData.overallAvg.toFixed(2)}`;
      const badgeW = Math.max(54, avgText.length * 6.4 + 10);
      const badgeX = pad.left + plotW - badgeW - 2;
      const badgeY = Math.max(pad.top + 2, avgY - 17);
      svg.appendChild(svgEl('rect', {
        x: badgeX.toFixed(1),
        y: badgeY.toFixed(1),
        width: badgeW.toFixed(1),
        height: 15,
        rx: 4,
        fill: '#f1f5f9',
        stroke: '#cbd5e1',
        'stroke-width': '0.8'
      }));
      const badgeLabel = svgEl('text', {
        x: (badgeX + badgeW / 2).toFixed(1),
        y: (badgeY + 11).toFixed(1),
        'text-anchor': 'middle',
        fill: '#334155',
        'font-size': '10',
        'font-weight': '600'
      });
      badgeLabel.textContent = avgText;
      svg.appendChild(badgeLabel);
    }

    // Series polylines first so dots sit on top
    for (let i = 0; i < chartData.series.length; i += 1) {
      const s = chartData.series[i];
      if (s.points.length >= 2) {
        const ptsAttr = s.points
          .map((p) => `${xScale(p.dateTimestamp).toFixed(1)},${yScale(p.gradeNumeric).toFixed(1)}`)
          .join(' ');
        svg.appendChild(svgEl('polyline', {
          points: ptsAttr,
          fill: 'none',
          stroke: s.color,
          'stroke-width': '2.4',
          'stroke-linecap': 'round',
          'stroke-linejoin': 'round'
        }));
      }
    }

    // Data point dots + hover targets
    for (let i = 0; i < chartData.series.length; i += 1) {
      const s = chartData.series[i];
      for (let j = 0; j < s.points.length; j += 1) {
        const p = s.points[j];
        const cx = xScale(p.dateTimestamp).toFixed(1);
        const cy = yScale(p.gradeNumeric).toFixed(1);

        const dot = svgEl('circle', {
          cx,
          cy,
          r: '4.5',
          fill: s.color,
          stroke: '#ffffff',
          'stroke-width': '1.8'
        });

        const hit = svgEl('circle', {
          cx,
          cy,
          r: '10',
          fill: 'transparent',
          style: 'cursor: pointer'
        });

        hit.addEventListener('mouseenter', (ev) => {
          dot.setAttribute('r', '6.8');
          showPointTooltip(tooltipEl, containerEl, p, s, ev.clientX, ev.clientY, labels);
        });
        hit.addEventListener('mousemove', (ev) => {
          showPointTooltip(tooltipEl, containerEl, p, s, ev.clientX, ev.clientY, labels);
        });
        hit.addEventListener('mouseleave', () => {
          dot.setAttribute('r', '4.5');
          if (tooltipEl) tooltipEl.classList.add('hidden');
        });

        svg.appendChild(dot);
        svg.appendChild(hit);
      }
    }

    containerEl.appendChild(svg);
  }

  const api = {
    SUBJECT_PALETTE,
    getSubjectColorMap,
    getSubjectGradeCounts,
    prepareChartData,
    renderLineChart
  };

  root.WilmaChart = api;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
