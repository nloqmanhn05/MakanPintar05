/* ==========================================================================
   MakanPintar: Admin Statistics tab
   Line charts over time plus a written report. Trend data comes from
   MakanStore.computeTrends(); charts are drawn by MakanCharts.line().
   ========================================================================== */
(function () {
  'use strict';

  const Shell = window.MakanShell;
  const Store = window.MakanStore;
  const Charts = window.MakanCharts;
  if (!Shell || !Store || !Charts) return;

  const { escapeHtml, formatRM } = Shell;
  const C = Charts.COLORS;

  let rangeDays = 7;

  const sum = (arr) => arr.reduce((n, v) => n + v, 0);
  const last = (arr) => arr[arr.length - 1] || 0;

  function delta(points) {
    const change = last(points) - (points[0] || 0);
    if (change > 0) return `<span class="chart-delta chart-delta--up">+${change}</span>`;
    if (change < 0) return `<span class="chart-delta chart-delta--down">${change}</span>`;
    return '<span class="chart-delta chart-delta--flat">no change</span>';
  }

  function chartCard(title, note, chartHtml) {
    return `
      <div class="console-card">
        <div class="console-section-head">
          <div class="console-card-title">${escapeHtml(title)}</div>
          ${note || ''}
        </div>
        ${chartHtml}
      </div>`;
  }

  function reportRow(label, cells) {
    return `<tr><td>${escapeHtml(label)}</td>${cells.map((c) => `<td class="num">${c}</td>`).join('')}</tr>`;
  }

  function render() {
    const body = document.getElementById('admin-stats-body');
    if (!body) return;

    const t = Store.computeTrends(rangeDays);
    const s = Store.computeStats();
    const revenue = s.perStall.reduce((n, st) => n + st.revenue, 0);
    const span = t.days + '-day';

    const sub = document.getElementById('admin-stats-sub');
    if (sub) sub.textContent = 'Last ' + t.days + ' days · ' + t.fullLabels[0] + ' to ' + t.fullLabels[t.fullLabels.length - 1];

    const rangeChips = [7, 14, 30].map((d) => `
      <button type="button" class="console-chip${rangeDays === d ? ' active' : ''}" data-stats-range="${d}">${d} days</button>`).join('');

    const usersChart = Charts.line({
      labels: t.labels,
      caption: 'Total accounts on each day. New sign-ups push the line up.',
      series: [
        { label: 'Students', color: C.amber, points: t.users.Student },
        { label: 'Vendors', color: C.brand, points: t.users.Vendor },
        { label: 'Admins', color: C.blue, points: t.users.Admin }
      ]
    });

    const stallsChart = Charts.line({
      labels: t.labels,
      caption: 'Vendor stalls by status on each day, from their approval history.',
      series: [
        { label: 'Pending', color: C.amber, points: t.stalls.pending },
        { label: 'Approved', color: C.brand, points: t.stalls.approved },
        { label: 'Rejected', color: C.red, points: t.stalls.rejected },
        { label: 'Suspended', color: C.maroon, points: t.stalls.suspended }
      ]
    });

    const ordersChart = Charts.line({
      labels: t.labels,
      caption: 'Orders placed each day, grouped by the status they ended in.',
      series: [
        { label: 'Open', color: C.amber, points: t.orders.open },
        { label: 'Collected', color: C.brand, points: t.orders.collected },
        { label: 'Rejected', color: C.red, points: t.orders.rejected },
        { label: 'Cancelled', color: C.orange, points: t.orders.cancelled }
      ]
    });

    const busiest = t.orders.total.indexOf(Math.max(...t.orders.total));
    const orderTotal = sum(t.orders.total);

    body.innerHTML = `
      <div class="console-card">
        <div class="console-card-title">Reporting period</div>
        <div class="console-chip-row" role="group" aria-label="Choose the reporting period">${rangeChips}</div>
      </div>

      ${chartCard('Users', `<span class="console-count">${last(t.users.total)}</span>`, usersChart)}
      ${chartCard('Vendor stall status', `<span class="console-count">${s.stalls.total}</span>`, stallsChart)}
      ${chartCard('Orders by status', `<span class="console-count">${orderTotal}</span>`, ordersChart)}

      <div class="console-card">
        <div class="console-card-title">Accounts and stalls</div>
        <table class="report-table">
          <thead>
            <tr><th>Metric</th><th class="num">Start</th><th class="num">Now</th><th class="num">Change</th></tr>
          </thead>
          <tbody>
            ${reportRow('All users', [t.users.total[0], last(t.users.total), delta(t.users.total)])}
            ${reportRow('Students', [t.users.Student[0], last(t.users.Student), delta(t.users.Student)])}
            ${reportRow('Vendors', [t.users.Vendor[0], last(t.users.Vendor), delta(t.users.Vendor)])}
            ${reportRow('Approved stalls', [t.stalls.approved[0], last(t.stalls.approved), delta(t.stalls.approved)])}
            ${reportRow('Pending stalls', [t.stalls.pending[0], last(t.stalls.pending), delta(t.stalls.pending)])}
            ${reportRow('Suspended accounts', ['N/A', s.users.suspended, 'N/A'])}
          </tbody>
        </table>
      </div>

      <div class="console-card">
        <div class="console-card-title">Activity in this ${escapeHtml(span)} period</div>
        <table class="report-table">
          <thead><tr><th>Metric</th><th class="num">Total</th></tr></thead>
          <tbody>
            ${reportRow('Orders placed', [orderTotal])}
            ${reportRow('Collected', [sum(t.orders.collected)])}
            ${reportRow('Rejected by stalls', [sum(t.orders.rejected)])}
            ${reportRow('Cancelled', [sum(t.orders.cancelled)])}
            ${reportRow('Still open', [sum(t.orders.open)])}
            ${reportRow('Busiest day', [orderTotal ? escapeHtml(t.fullLabels[busiest]) + ' (' + t.orders.total[busiest] + ')' : 'N/A'])}
            ${reportRow('Feedback received', [sum(t.feedback.received)])}
            ${reportRow('Feedback resolved', [sum(t.feedback.resolved)])}
            ${reportRow('Collected value (all time)', [formatRM(revenue)])}
          </tbody>
        </table>
        <p class="console-muted">Orders are paid at the stall counter, so this is a record of collected meals rather than online payments.</p>
      </div>`;
  }

  document.getElementById('admin-stats-body')?.addEventListener('click', (e) => {
    const chip = e.target.closest('[data-stats-range]');
    if (!chip) return;
    rangeDays = Number(chip.dataset.statsRange) || 7;
    render();
  });

  /* ---------- Data / Posting segments ---------- */
  // Data shows the charts above; Posting shows the calendar (js/admin/posting.js).
  const TOP_KEY = 'mp_stats_top';
  let top = 'data';
  try {
    if (sessionStorage.getItem(TOP_KEY) === 'posting') top = 'posting';
  } catch { /* ignore */ }

  function renderTab() {
    document.querySelectorAll('[data-stats-top]').forEach((btn) => {
      const on = btn.dataset.statsTop === top;
      btn.classList.toggle('active', on);
      btn.setAttribute('aria-selected', String(on));
    });
    const dataPanel = document.getElementById('stats-panel-data');
    const postingPanel = document.getElementById('stats-panel-posting');
    if (dataPanel) dataPanel.hidden = top !== 'data';
    if (postingPanel) postingPanel.hidden = top !== 'posting';

    if (top === 'posting') {
      const sub = document.getElementById('admin-stats-sub');
      if (sub) sub.textContent = 'Post holidays and events for vendors';
      window.AdminPosting?.render();
    } else {
      render();
    }
  }

  document.getElementById('stats-top')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-stats-top]');
    if (!btn || btn.dataset.statsTop === top) return;
    top = btn.dataset.statsTop;
    try { sessionStorage.setItem(TOP_KEY, top); } catch { /* ignore */ }
    renderTab();
  });

  Shell.register('statistics', renderTab);
  window.AdminStatistics = { render: renderTab };
})();
