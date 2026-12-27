/* ==========================================================================
   MakanPintar: Vendor Dashboard (vendor-dashboard.html)
   Campus calendar on top (posted by the admin, read-only here), then the
   stall's own numbers: today's orders, revenue, top items and a daily trend.
   ========================================================================== */
(function () {
  'use strict';

  const Shell = window.MakanShell;
  const Store = window.MakanStore;
  const Ctx = window.VendorCtx;
  const Cal = window.MakanCalendar;
  const Charts = window.MakanCharts;
  if (!Shell || !Store || !Ctx || !Cal || !Charts) return;

  const { escapeHtml, formatRM } = Shell;

  const lockedBox = document.getElementById('dash-locked');
  const content = document.getElementById('dash-content');
  const upcomingBox = document.getElementById('dash-upcoming');
  const statsBox = document.getElementById('dash-stats');
  let calendar = null;
  let days = 7;

  function tile(icon, label, value, wide) {
    return `
      <div class="v-tile${wide ? ' v-tile--wide' : ''}">
        <span class="v-tile-label"><span class="material-symbols-outlined" aria-hidden="true">${icon}</span>${escapeHtml(label)}</span>
        <span class="v-tile-value">${escapeHtml(value)}</span>
      </div>`;
  }

  function upcomingHtml() {
    const today = Store.dateKey(Date.now());
    const list = Store.listUpcoming(14);
    return `
      <div class="console-card-title">Next 14 days</div>
      ${list.length
        ? `<ul class="cal-upcoming">${list.map((e) => `
            <li class="cal-entry ${Cal.typeClass(e.type)}">
              <span class="cal-entry-icon material-symbols-outlined" aria-hidden="true">${Cal.TYPE_ICON[e.type] || 'event'}</span>
              <div class="cal-entry-main">
                <div class="cal-entry-title">${escapeHtml(e.title)}</div>
                <div class="cal-entry-meta">${escapeHtml(e.type)} · ${escapeHtml(Cal.rangeText(e))}</div>
                ${e.note ? `<div class="cal-entry-note">${escapeHtml(e.note)}</div>` : ''}
              </div>
              <span class="cal-entry-when${Cal.whenText(e, today) === 'Now' ? ' is-now' : ''}">${escapeHtml(Cal.whenText(e, today))}</span>
            </li>`).join('')}</ul>`
        : '<p class="console-muted">Nothing is planned for the next 14 days. Cook as usual.</p>'}`;
  }

  function statsHtml(stall) {
    const s = Store.vendorStats(stall.id, days);
    const b = s.byStatus;
    const inProgress = b.accepted + b.preparing + b.ready;
    const maxQty = s.topItems.length ? s.topItems[0].qty : 0;

    const top = s.topItems.length
      ? `<ol class="vd-top-list">${s.topItems.map((item) => `
          <li class="vd-top-row">
            <span>${escapeHtml(item.name)}</span>
            <span class="vd-top-qty">${item.qty} sold</span>
            <span class="vd-top-bar" aria-hidden="true"><span style="width:${Math.max(6, Math.round((item.qty / maxQty) * 100))}%"></span></span>
          </li>`).join('')}</ol>`
      : '<p class="console-muted">No orders in this period yet.</p>';

    const trend = Charts.line({
      labels: s.labels,
      series: [{ label: 'Orders', color: Charts.COLORS.brand, points: s.daily }],
      caption: 'Orders placed per day, last ' + s.days + ' days.',
      emptyText: 'Not enough data to draw a trend yet.'
    });

    return `
      <div class="console-card">
        <div class="console-card-title">Today's orders</div>
        <div class="vd-tiles">
          ${tile('receipt_long', 'All orders', String(s.todayTotal), true)}
          ${tile('fiber_new', 'New', String(b.pending))}
          ${tile('skillet', 'In progress', String(inProgress))}
          ${tile('task_alt', 'Collected', String(b.collected))}
          ${tile('block', 'Rejected / cancelled', String(b.rejected + b.cancelled))}
        </div>
      </div>
      <div class="console-card">
        <div class="console-card-title">Revenue (collected orders)</div>
        <div class="vd-tiles vd-tiles--3">
          ${tile('today', 'Today', formatRM(s.revenue.today))}
          ${tile('date_range', '7 days', formatRM(s.revenue.week))}
          ${tile('calendar_month', '30 days', formatRM(s.revenue.month))}
        </div>
      </div>
      <div class="console-card">
        <div class="console-card-title">Top items · last ${s.days} days</div>
        ${top}
      </div>
      <div class="console-card">
        <div class="console-card-title">Orders per day</div>
        ${trend}
      </div>`;
  }

  function showLocked(stall) {
    lockedBox.innerHTML = Ctx.lockedHtml(stall);
    lockedBox.hidden = false;
    content.hidden = true;
  }

  function render() {
    const stall = Ctx.stall();
    const sub = document.getElementById('vendor-dash-sub');
    if (sub) sub.textContent = stall ? stall.name : 'No stall yet';

    if (!Ctx.isApproved(stall)) {
      showLocked(stall);
      return;
    }
    lockedBox.hidden = true;
    content.hidden = false;

    if (!calendar) {
      calendar = Cal.mount(document.getElementById('vendor-cal'), {
        mode: 'view',
        getEvents: () => Store.listEvents(),
        emptyText: 'Nothing posted for this day.'
      });
    } else {
      calendar.render();
    }
    upcomingBox.innerHTML = upcomingHtml();
    statsBox.innerHTML = statsHtml(stall);
    document.querySelectorAll('#dash-range [data-days]').forEach((btn) => {
      btn.classList.toggle('active', Number(btn.dataset.days) === days);
    });
  }

  document.getElementById('dash-range')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-days]');
    if (!btn) return;
    days = Number(btn.dataset.days) || 7;
    render();
  });

  // The locked card's button points at the Stall tab, which lives on vendor.html.
  lockedBox?.addEventListener('click', (e) => {
    if (e.target.closest('[data-nav="stall"]')) window.location.href = 'vendor.html#stall';
  });

  Shell.register('dashboard', render);

  Shell.start({
    role: 'Vendor',
    defaultView: 'dashboard'
  });
})();
