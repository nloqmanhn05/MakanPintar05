/* ==========================================================================
   MakanPintar: Vendor Orders tab (order queue)
   New -> In progress -> Done. One next-step button per order, plus
   Reject (from New) or Cancel (from Accepted / Preparing) with a reason.
   ========================================================================== */
(function () {
  'use strict';

  const Shell = window.MakanShell;
  const Store = window.MakanStore;
  const Ctx = window.VendorCtx;
  if (!Shell || !Store || !Ctx) return;

  const { escapeHtml, formatRM, timeAgo, showToast } = Shell;

  const STATUS_LABEL = {
    pending: 'New',
    accepted: 'Accepted',
    preparing: 'Preparing',
    ready: 'Ready',
    collected: 'Collected',
    rejected: 'Rejected',
    cancelled: 'Cancelled'
  };

  const NEXT_STEP = {
    pending: { status: 'accepted', label: 'Accept', icon: 'check' },
    accepted: { status: 'preparing', label: 'Start preparing', icon: 'skillet' },
    preparing: { status: 'ready', label: 'Mark ready', icon: 'notifications_active' },
    ready: { status: 'collected', label: 'Mark collected', icon: 'task_alt' }
  };

  const STOP_STEP = {
    pending: { status: 'rejected', label: 'Reject' },
    accepted: { status: 'cancelled', label: 'Cancel' },
    preparing: { status: 'cancelled', label: 'Cancel' }
  };

  const QUICK_REASONS = ['Sold out', 'Stall closing soon', 'Too busy right now'];
  const DONE_LIMIT = 15;

  function startOfToday() {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d.getTime();
  }

  function orderCard(o) {
    const next = NEXT_STEP[o.status];
    const stop = STOP_STEP[o.status];
    const addons = o.addons && o.addons.length ? ' · ' + o.addons.join(', ') : '';
    return `
      <article class="v-order-card v-order--${o.status}">
        <div class="v-order-top">
          <span class="v-order-token">${escapeHtml(o.token)}</span>
          <span class="status-pill st-${o.status}">${STATUS_LABEL[o.status] || escapeHtml(o.status)}</span>
          <span class="v-order-time">${escapeHtml(timeAgo(o.createdAt))}</span>
        </div>
        <div class="v-order-dish">${escapeHtml(o.qty + 'x ' + o.dish + addons)}</div>
        <div class="v-order-meta">
          <span>${escapeHtml(o.studentName || o.studentEmail || 'Student')}</span>
          <span class="v-order-total">${escapeHtml(o.totalText || formatRM(o.total))}</span>
        </div>
        ${o.reason ? `<div class="reason-note"><span class="material-symbols-outlined" aria-hidden="true">info</span><span>${escapeHtml(o.reason)}</span></div>` : ''}
        ${next || stop ? `
          <div class="console-actions">
            ${stop ? `<button type="button" class="console-btn console-btn--small console-btn--ghost-danger" data-order-stop="${escapeHtml(o.id)}" data-to="${stop.status}">${stop.label}</button>` : ''}
            ${next ? `<button type="button" class="console-btn console-btn--small" data-order-next="${escapeHtml(o.id)}" data-to="${next.status}">
              <span class="material-symbols-outlined" aria-hidden="true">${next.icon}</span>${next.label}</button>` : ''}
          </div>` : ''}
      </article>`;
  }

  // Banner for the next holiday or campus event. Dismissed per entry, per day, for this tab.
  const DISMISS_KEY = 'mp_cal_notice_dismissed';

  function currentNotice() {
    const Cal = window.MakanCalendar;
    if (!Cal) return null;
    const notice = Cal.nextNotice(Store.listEvents(), Store.dateKey(Date.now()), 7);
    if (!notice) return null;
    notice.dismissId = notice.event.id + '|' + notice.state + '|' + Store.dateKey(Date.now());
    let dismissed = null;
    try { dismissed = sessionStorage.getItem(DISMISS_KEY); } catch { /* ignore */ }
    return dismissed === notice.dismissId ? null : notice;
  }

  function noticeHtml() {
    const n = currentNotice();
    if (!n) return '';
    const now = n.state === 'today';
    return `
      <div class="cal-banner${now ? ' is-now' : ''}" role="status">
        <span class="material-symbols-outlined" aria-hidden="true">${now ? 'event_busy' : 'event_upcoming'}</span>
        <a class="cal-banner-text" href="vendor-dashboard.html">
          ${escapeHtml(n.text)}
          <small>${escapeHtml(n.sub || 'Plan how much to cook. Open the Dashboard calendar.')}</small>
        </a>
        <button type="button" class="cal-banner-close" data-notice-close="${escapeHtml(n.dismissId)}" aria-label="Dismiss notice">
          <span class="material-symbols-outlined" aria-hidden="true">close</span>
        </button>
      </div>`;
  }

  function section(title, orders, emptyText) {
    return `
      <div class="console-section-head">
        <span class="console-section-title">${escapeHtml(title)}</span>
        <span class="console-count">${orders.length}</span>
      </div>
      ${orders.length
        ? `<div class="v-order-list">${orders.map(orderCard).join('')}</div>`
        : `<div class="console-empty">${escapeHtml(emptyText)}</div>`}`;
  }

  function render() {
    const body = document.getElementById('vendor-orders-body');
    const sub = document.getElementById('vendor-orders-sub');
    if (!body) return;
    const stall = Ctx.stall();
    if (sub) sub.textContent = stall ? stall.name : 'No stall yet';

    if (!Ctx.isApproved(stall)) {
      body.innerHTML = Ctx.lockedHtml(stall);
      return;
    }

    const orders = Store.ordersForStall(stall.id);
    const fresh = orders.filter((o) => o.status === 'pending').sort((a, b) => a.createdAt - b.createdAt);
    const inProgress = orders
      .filter((o) => ['accepted', 'preparing', 'ready'].includes(o.status))
      .sort((a, b) => a.createdAt - b.createdAt);
    const done = orders.filter((o) => !Store.isOpenStatus(o.status)).slice(0, DONE_LIMIT);

    const today = startOfToday();
    const todayOrders = orders.filter((o) => o.createdAt >= today);
    const todayRevenue = todayOrders
      .filter((o) => o.status === 'collected')
      .reduce((sum, o) => sum + (o.total || 0), 0);

    body.innerHTML = `
      ${noticeHtml()}
      <div class="v-summary">
        <div>
          <div class="v-summary-title">${escapeHtml(stall.name)}</div>
          <div class="v-summary-sub">Today: ${todayOrders.length} ${todayOrders.length === 1 ? 'order' : 'orders'} · ${formatRM(todayRevenue)} collected</div>
        </div>
        <button type="button" class="status-pill ${stall.isOpen ? 'st-open' : 'st-closed'} v-open-pill" data-nav="stall"
          aria-label="Stall is ${stall.isOpen ? 'open' : 'closed'}. Change in the Stall tab">
          <span class="material-symbols-outlined" aria-hidden="true">${stall.isOpen ? 'storefront' : 'door_front'}</span>
          ${stall.isOpen ? 'Open' : 'Closed'}
        </button>
      </div>
      ${stall.isOpen ? '' : '<div class="console-empty">Your stall is closed, so students cannot place new orders. Open it in the Stall tab.</div>'}
      ${section('New', fresh, 'No new orders. They appear here as soon as a student orders.')}
      ${section('In progress', inProgress, 'Nothing cooking right now.')}
      ${section('Done', done, 'Collected, rejected and cancelled orders show here.')}
    `;
  }

  function act(orderId, to, reason) {
    const user = Ctx.user();
    if (!user) return;
    const res = Store.transitionOrder(orderId, to, { type: 'vendor', email: user.email }, reason);
    if (!res.ok) {
      showToast(res.error);
    } else {
      const label = { accepted: 'accepted', preparing: 'is being prepared', ready: 'is ready for pickup', collected: 'collected', rejected: 'rejected', cancelled: 'cancelled' }[to];
      showToast(res.order.token + ' ' + label);
    }
    render();
    window.VendorMain?.updateBadges();
  }

  document.getElementById('vendor-orders-body')?.addEventListener('click', async (e) => {
    const closeBtn = e.target.closest('[data-notice-close]');
    if (closeBtn) {
      try { sessionStorage.setItem(DISMISS_KEY, closeBtn.dataset.noticeClose); } catch { /* ignore */ }
      render();
      return;
    }
    const nextBtn = e.target.closest('[data-order-next]');
    if (nextBtn) {
      act(nextBtn.dataset.orderNext, nextBtn.dataset.to);
      return;
    }
    const stopBtn = e.target.closest('[data-order-stop]');
    if (stopBtn) {
      const id = stopBtn.dataset.orderStop;
      const to = stopBtn.dataset.to;
      const order = Store.getOrder(id);
      if (!order) return;
      const reason = await Shell.askReason({
        title: (to === 'rejected' ? 'Reject ' : 'Cancel ') + order.token,
        subtitle: 'The student sees this reason on their order.',
        placeholder: 'e.g. Sold out',
        confirmLabel: to === 'rejected' ? 'Reject order' : 'Cancel order',
        quickReasons: QUICK_REASONS
      });
      if (reason) act(id, to, reason);
    }
  });

  Shell.register('orders', render);
})();
