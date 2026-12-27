/* ==========================================================================
   MakanPintar: Tiny SVG chart builders (no libraries)
   Donut charts for the admin Dashboard, line charts for Statistics.
   Every function returns an HTML string; styling lives in css/admin.css.
   Exposes window.MakanCharts. Load before the admin page scripts.
   ========================================================================== */
(function () {
  'use strict';

  // Chart colours reuse the app palette so charts match the rest of the UI.
  const COLORS = {
    brand: '#00b14f',
    green: '#0b8f45',
    amber: '#f59e0b',
    blue: '#4a78d4',
    orange: '#ca4b07',
    red: '#ba1a1a',
    maroon: '#93000a',
    grey: '#9aa8a0',
    teal: '#0f9b8e',
    purple: '#7a5cd6'
  };

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function num(v) {
    const n = Number(v);
    return Number.isFinite(n) ? n : 0;
  }

  function legendRows(items, total, showPct) {
    return items.map((s) => {
      const pct = total > 0 ? Math.round((num(s.value) / total) * 100) : 0;
      return `
        <div class="legend-item">
          <span class="legend-dot" style="background:${esc(s.color || COLORS.grey)}" aria-hidden="true"></span>
          <span class="legend-label">${esc(s.label)}</span>
          <span class="legend-value">${esc(s.value)}${showPct ? ' · ' + pct + '%' : ''}</span>
        </div>`;
    }).join('');
  }

  /* ---------- Donut ---------- */

  // opts: { segments:[{label,value,color}], centerValue, centerLabel, emptyText }
  function donut(opts) {
    const o = opts || {};
    const SIZE = 120;
    const STROKE = 16;
    const radius = (SIZE - STROKE) / 2;
    const circ = 2 * Math.PI * radius;
    const mid = SIZE / 2;

    const all = (o.segments || []).map((s) => ({ ...s, value: num(s.value) }));
    const segs = all.filter((s) => s.value > 0);
    const total = segs.reduce((sum, s) => sum + s.value, 0);

    let offset = 0;
    const rings = segs.map((s) => {
      const len = (s.value / total) * circ;
      const ring =
        `<circle cx="${mid}" cy="${mid}" r="${radius}" fill="none"` +
        ` stroke="${esc(s.color || COLORS.brand)}" stroke-width="${STROKE}"` +
        ` stroke-dasharray="${len.toFixed(2)} ${(circ - len).toFixed(2)}"` +
        ` stroke-dashoffset="${(-offset).toFixed(2)}"></circle>`;
      offset += len;
      return ring;
    }).join('');

    const centerValue = o.centerValue != null ? o.centerValue : total;
    const summary = segs.map((s) => s.label + ' ' + s.value).join(', ') || 'no data';

    return `
      <div class="chart-row">
        <svg class="chart-donut" viewBox="0 0 ${SIZE} ${SIZE}" role="img"
          aria-label="${esc((o.centerLabel || 'Breakdown') + ': ' + summary)}">
          <circle cx="${mid}" cy="${mid}" r="${radius}" fill="none"
            stroke="var(--surface-container)" stroke-width="${STROKE}"></circle>
          <g transform="rotate(-90 ${mid} ${mid})">${rings}</g>
          <text class="chart-donut-total" x="${mid}" y="${mid + 2}">${esc(centerValue)}</text>
          ${o.centerLabel ? `<text class="chart-donut-cap" x="${mid}" y="${mid + 18}">${esc(o.centerLabel)}</text>` : ''}
        </svg>
        <div class="chart-legend">${legendRows(all, total, true)}</div>
      </div>
      ${total === 0 ? `<p class="chart-empty">${esc(o.emptyText || 'Nothing recorded yet.')}</p>` : ''}`;
  }

  /* ---------- Line ---------- */

  // Gridline labels stay whole numbers: yMax is always 4 x a round step.
  function niceScale(peak) {
    const steps = [1, 2, 5, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000];
    for (const step of steps) {
      if (step * 4 >= peak) return { max: step * 4, step };
    }
    const step = Math.ceil(peak / 4);
    return { max: step * 4, step };
  }

  // opts: { labels:[], series:[{label,color,points:[]}], caption, emptyText }
  function line(opts) {
    const o = opts || {};
    const labels = o.labels || [];
    const series = (o.series || []).filter((s) => Array.isArray(s.points) && s.points.length);

    if (labels.length < 2 || !series.length) {
      return `<p class="chart-empty">${esc(o.emptyText || 'Not enough data to draw a trend yet.')}</p>`;
    }

    const W = 320;
    const H = 176;
    const padL = 24;
    const padR = 10;
    const padT = 12;
    const padB = 28;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    let peak = 0;
    series.forEach((s) => s.points.forEach((p) => { peak = Math.max(peak, num(p)); }));
    const scale = niceScale(peak);

    const n = labels.length;
    const xAt = (i) => padL + (i * plotW) / (n - 1);
    const yAt = (v) => padT + (1 - num(v) / scale.max) * plotH;

    const grid = [0, 1, 2, 3, 4].map((k) => {
      const value = scale.step * k;
      const y = yAt(value).toFixed(1);
      return `
        <line class="chart-grid" x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}"></line>
        <text class="chart-axis-text" x="${padL - 5}" y="${y}" text-anchor="end" dominant-baseline="middle">${value}</text>`;
    }).join('');

    const xLabels = labels.map((label, i) => {
      const anchor = i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle';
      const x = i === 0 ? padL - 1 : i === n - 1 ? W - padR + 1 : xAt(i);
      return `<text class="chart-axis-text" x="${x.toFixed(1)}" y="${H - 9}" text-anchor="${anchor}">${esc(label)}</text>`;
    }).join('');

    // Series that share the same values sit on top of each other, so each one gets
    // its own dash pattern and the lines stay telling apart.
    const DASHES = ['', '7 4', '2 3', '9 3 2 3'];

    const paths = series.map((s, si) => {
      const pts = s.points.map((p, i) => `${xAt(i).toFixed(1)},${yAt(p).toFixed(1)}`).join(' ');
      const dots = s.points
        .map((p, i) => `<circle cx="${xAt(i).toFixed(1)}" cy="${yAt(p).toFixed(1)}" r="2.6" fill="${esc(s.color)}"></circle>`)
        .join('');
      const dash = DASHES[si % DASHES.length];
      return `<polyline class="chart-line" points="${pts}" fill="none" stroke="${esc(s.color)}"` +
        `${dash ? ` stroke-dasharray="${dash}"` : ''}></polyline>${dots}`;
    }).join('');

    const summary = series.map((s) => s.label + ': ' + s.points.join(', ')).join('. ');
    const legend = series.map((s) => ({
      label: s.label,
      color: s.color,
      value: s.points[s.points.length - 1]
    }));

    return `
      <div class="chart-line-wrap">
        <svg class="chart-line-svg" viewBox="0 0 ${W} ${H}" role="img"
          aria-label="${esc((o.caption || 'Trend') + '. ' + summary)}">
          ${grid}${xLabels}${paths}
        </svg>
      </div>
      <div class="chart-legend chart-legend--row">${legendRows(legend, 0, false)}</div>
      ${o.caption ? `<p class="chart-caption">${esc(o.caption)}</p>` : ''}`;
  }

  window.MakanCharts = { COLORS, donut, line };
})();
