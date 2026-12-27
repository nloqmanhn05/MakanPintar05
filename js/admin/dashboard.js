/* ==========================================================================
   MakanPintar: Admin Dashboard tab
   Headline numbers plus donut charts. Trends over time live on Statistics.
   ========================================================================== */
(function () {
  'use strict';

  const Shell = window.MakanShell;
  const Store = window.MakanStore;
  const Charts = window.MakanCharts;
  if (!Shell || !Store || !Charts) return;

  const { escapeHtml, formatRM } = Shell;
  const C = Charts.COLORS;

  function statCard(icon, value, label, sub, tone) {
    return `
      <div class="stat-card${tone ? tone.split(' ').map(function (t) { return ' stat-card--' + t; }).join('') : ''}">
        <span class="material-symbols-outlined stat-icon" aria-hidden="true">${icon}</span>
        <span class="stat-value">${escapeHtml(value)}</span>
        <span class="stat-label">${escapeHtml(label)}</span>
        ${sub ? `<span class="stat-sub">${escapeHtml(sub)}</span>` : ''}
      </div>`;
  }

  function barRow(name, value, max, right, tag) {
    const pct = max > 0 ? Math.max(4, Math.round((value / max) * 100)) : 0;
    return `
      <div class="bar-row">
        <div class="bar-row-top">
          <span class="bar-row-name">${escapeHtml(name)}${tag ? ` <span class="bar-row-tag">${escapeHtml(tag)}</span>` : ''}</span>
          <span class="bar-row-value">${escapeHtml(right)}</span>
        </div>
        <div class="bar-track"><span class="bar-fill" style="width:${pct}%"></span></div>
      </div>`;
  }

  function donutCard(title, chartHtml, footer) {
    return `
      <div class="console-card">
        <div class="console-card-title">${escapeHtml(title)}</div>
        ${chartHtml}
        ${footer || ''}
      </div>`;
  }

  function render() {
    const body = document.getElementById('admin-dash-body');
    if (!body) return;
    const s = Store.computeStats();
    const o = s.orders.byStatus;

    const perStallMax = s.perStall.length ? s.perStall[0].orders : 0;
    const perStallHtml = s.perStall.length
      ? s.perStall.map((st) => barRow(
          st.name,
          st.orders,
          perStallMax,
          st.orders + (st.orders === 1 ? ' order' : ' orders') + (st.today ? ' · ' + st.today + ' today' : ''),
          st.source === 'vendor' ? 'Vendor' : 'Listed'
        )).join('')
      : '<div class="console-empty">No orders yet. Stalls appear here after their first order.</div>';

    const topMax = s.topItems.length ? s.topItems[0].qty : 0;
    const topHtml = s.topItems.length
      ? s.topItems.map((it, i) => barRow((i + 1) + '. ' + it.name, it.qty, topMax, it.qty + ' sold', it.stall)).join('')
      : '<div class="console-empty">No items ordered yet.</div>';

    const revenue = s.perStall.reduce((sum, st) => sum + st.revenue, 0);

    const usersDonut = Charts.donut({
      centerValue: s.users.total,
      centerLabel: 'users',
      emptyText: 'No accounts yet.',
      segments: [
        { label: 'Students', value: s.users.Student, color: C.amber },
        { label: 'Vendors', value: s.users.Vendor, color: C.brand },
        { label: 'Admins', value: s.users.Admin, color: C.blue }
      ]
    });

    const stallsDonut = Charts.donut({
      centerValue: s.stalls.total,
      centerLabel: 'stalls',
      emptyText: 'No vendor stalls registered yet.',
      segments: [
        { label: 'Pending', value: s.stalls.pending, color: C.amber },
        { label: 'Approved', value: s.stalls.approved, color: C.brand },
        { label: 'Rejected', value: s.stalls.rejected, color: C.red },
        { label: 'Suspended', value: s.stalls.suspended, color: C.maroon }
      ]
    });

    const ordersDonut = Charts.donut({
      centerValue: s.orders.total,
      centerLabel: 'orders',
      emptyText: 'No orders placed yet.',
      segments: [
        { label: 'Open', value: o.open, color: C.amber },
        { label: 'Collected', value: o.collected, color: C.brand },
        { label: 'Rejected', value: o.rejected, color: C.red },
        { label: 'Cancelled', value: o.cancelled, color: C.orange }
      ]
    });

    const feedbackDonut = Charts.donut({
      centerValue: s.feedback.total,
      centerLabel: 'messages',
      emptyText: 'No complaints received yet.',
      segments: [
        { label: 'Open', value: s.feedback.open, color: C.amber },
        { label: 'Resolved', value: s.feedback.resolved, color: C.brand }
      ]
    });

    body.innerHTML = `
      <div class="stat-grid stat-grid--tiered">
        ${statCard('receipt_long', String(s.orders.today), 'Orders today', s.orders.total + ' in total', 'brand main')}
        ${statCard('pending_actions', String(o.open), 'Open orders', o.collected + ' collected')}
        ${statCard('storefront', String(s.stalls.approved), 'Live vendor stalls', s.stalls.pending + ' pending approval', s.stalls.pending ? 'warn' : '')}
        ${statCard('group', String(s.users.total), 'Users', s.users.suspended + ' suspended', s.users.suspended ? 'danger' : '')}
      </div>

      ${donutCard('Users by role', usersDonut)}
      ${donutCard('Vendor stalls by status', stallsDonut)}
      ${donutCard('Orders by status', ordersDonut,
        `<p class="console-muted">Collected value: <strong>${formatRM(revenue)}</strong> (paid at the counter)</p>`)}
      ${donutCard('Feedback', feedbackDonut,
        s.feedback.open
          ? `<button type="button" class="console-btn console-btn--secondary" data-nav="feedback">
               Review ${s.feedback.open} open ${s.feedback.open === 1 ? 'complaint' : 'complaints'}
             </button>`
          : '')}

      <div class="console-card">
        <div class="console-card-title">Orders per stall</div>
        <div class="bar-list">${perStallHtml}</div>
      </div>

      <div class="console-card">
        <div class="console-card-title">Top 5 items</div>
        <div class="bar-list">${topHtml}</div>
      </div>

      <button type="button" class="console-btn console-btn--secondary" data-nav="statistics">
        <span class="material-symbols-outlined" aria-hidden="true">show_chart</span>See trends over time
      </button>`;
  }

  Shell.register('dashboard', render);
  window.AdminDashboard = { render };
})();
