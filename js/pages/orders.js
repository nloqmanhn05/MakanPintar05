/* ==========================================================================
   MakanPintar: My Orders List Module (view-orders)
   Shows only the signed-in student's orders (shared store: js/core/store.js).
   Listed-stall orders: the student marks them Collected / Reopen.
   Vendor-stall orders: the stall moves them along; the student sees a timeline
   and can cancel while the order is still waiting for the stall.
   ========================================================================== */

(function () {
  'use strict';

  const App = window.MakanApp;
  if (!App || !document.getElementById('view-orders')) return;

  const {
    state,
    saveOrderDraft,
    escapeHtml,
    findSwapOfferMeal,
    showToast,
    navigate
  } = App;
  const Store = window.MakanStore || null;

  const VENDOR_STATUS = {
    pending: { label: 'Waiting for stall', cls: 'st-pending' },
    accepted: { label: 'Accepted', cls: 'st-accepted' },
    preparing: { label: 'Preparing', cls: 'st-preparing' },
    ready: { label: 'Ready, collect at counter', cls: 'st-ready' },
    collected: { label: 'Collected', cls: 'st-collected' },
    rejected: { label: 'Rejected', cls: 'st-rejected' },
    cancelled: { label: 'Cancelled', cls: 'st-cancelled' }
  };

  const STEPS = [
    { status: 'pending', label: 'Sent' },
    { status: 'accepted', label: 'Accepted' },
    { status: 'preparing', label: 'Preparing' },
    { status: 'ready', label: 'Ready' },
    { status: 'collected', label: 'Collected' }
  ];

  function timeline(order) {
    const reached = new Set((order.history || []).map((h) => h.status));
    reached.add(order.status);
    const stopped = order.status === 'rejected' || order.status === 'cancelled';
    const currentIdx = STEPS.findIndex((s) => s.status === order.status);
    return `
      <ol class="order-timeline${stopped ? ' is-stopped' : ''}" aria-label="Order progress">
        ${STEPS.map((s, i) => {
          const done = reached.has(s.status);
          const current = i === currentIdx;
          return `<li class="order-step${done ? ' is-done' : ''}${current ? ' is-current' : ''}">
            <span class="order-step-dot" aria-hidden="true"></span>
            <span class="order-step-label">${s.label}</span>
          </li>`;
        }).join('')}
      </ol>`;
  }

  function mockCard(order) {
    const isCollected = order.status === 'collected';
    const isCancelled = order.status === 'cancelled';
    const addonsText = order.addons && order.addons.length > 0
      ? `${order.qty}x · ${order.addons.join(', ')}`
      : `${order.qty}x · Standard serving`;
    let pill = '<span class="order-status-pill">Ready to Collect</span>';
    if (isCollected) pill = '<span class="order-status-pill collected">Collected</span>';
    if (isCancelled) pill = '<span class="status-pill st-cancelled">Cancelled</span>';
    return `
      <article class="order-list-card${isCollected || isCancelled ? ' is-collected' : ''}" data-order-detail="${escapeHtml(order.id)}" role="button" tabindex="0">
        <div class="order-list-top">
          <img class="order-list-thumb" src="${escapeHtml(order.image)}" alt="${escapeHtml(order.dish)}" loading="lazy">
          <div class="order-list-info">
            <div class="order-list-meta">
              <span class="order-token-pill">${escapeHtml(order.token)}</span>
              ${pill}
            </div>
            <div class="order-list-dish">${escapeHtml(order.dish)}</div>
            <div class="order-list-stall">${escapeHtml(order.stall)}</div>
            <div class="order-list-addons">${escapeHtml(addonsText)}</div>
          </div>
        </div>
        ${isCancelled && order.reason ? `<div class="reason-note"><span class="material-symbols-outlined" aria-hidden="true">info</span><span>${escapeHtml(order.reason)}</span></div>` : ''}
        <div class="order-list-bottom">
          <span class="order-list-price">${escapeHtml(order.totalText)}</span>
          <div class="order-list-actions">
            ${isCancelled ? '' : `<button type="button" class="order-action-btn" data-toggle-collected="${escapeHtml(order.id)}">
              ${isCollected ? 'Reopen' : 'Collected'}
            </button>`}
          </div>
        </div>
      </article>`;
  }

  function vendorCard(order) {
    const info = VENDOR_STATUS[order.status] || { label: order.status, cls: '' };
    const finished = !Store || !Store.isOpenStatus(order.status);
    const stopped = order.status === 'rejected' || order.status === 'cancelled';
    return `
      <article class="order-list-card${finished ? ' is-collected' : ''}${order.status === 'ready' ? ' is-ready' : ''}" data-order-detail="${escapeHtml(order.id)}" role="button" tabindex="0">
        <div class="order-list-top">
          <img class="order-list-thumb" src="${escapeHtml(order.image)}" alt="${escapeHtml(order.dish)}" loading="lazy">
          <div class="order-list-info">
            <div class="order-list-meta">
              <span class="order-token-pill">${escapeHtml(order.token)}</span>
              <span class="status-pill ${info.cls}">${escapeHtml(info.label)}</span>
            </div>
            <div class="order-list-dish">${escapeHtml(order.dish)}</div>
            <div class="order-list-stall">${escapeHtml(order.stall)}</div>
            <div class="order-list-addons">${escapeHtml(order.qty + 'x · Pay at the counter')}</div>
          </div>
        </div>
        ${stopped ? '' : timeline(order)}
        ${stopped ? `<div class="reason-note"><span class="material-symbols-outlined" aria-hidden="true">info</span><span>${escapeHtml(order.reason || 'No reason given')}</span></div>` : ''}
        <div class="order-list-bottom">
          <span class="order-list-price">${escapeHtml(order.totalText)}</span>
          <div class="order-list-actions">
            ${order.status === 'pending'
              ? `<button type="button" class="order-action-btn" data-cancel-order="${escapeHtml(order.id)}">Cancel</button>`
              : ''}
          </div>
        </div>
      </article>`;
  }

  function renderOrdersList() {
    const listEl = document.getElementById('orders-list');
    if (!listEl) return;

    const titleEl = document.getElementById('orders-summary-title');
    const subEl = document.getElementById('orders-summary-sub');
    const pillEl = document.getElementById('orders-count-pill');

    const activeCount = state.orders.filter(App.isOpenOrder).length;
    if (pillEl) pillEl.textContent = `${activeCount} active`;

    if (state.orders.length === 0) {
      if (titleEl) titleEl.textContent = 'No Meal Passes Yet';
      if (subEl) subEl.textContent = 'Pick a meal from Explore or Swap to create an order pass';
      listEl.innerHTML = `
        <div class="empty-state">
          <span class="material-symbols-outlined">receipt_long</span>
          <div style="font-weight:700;color:var(--text);">Your order list is empty</div>
          <div style="font-size:12px;margin-top:4px;">Place multiple orders across stalls and track all your passes here.</div>
          <button type="button" class="budget-pill active" data-nav="explore" style="margin-top:12px;">
            Browse Meals
          </button>
        </div>
      `;
      return;
    }

    if (titleEl) titleEl.textContent = activeCount > 0 ? 'Active Meal Passes' : 'All Passes Collected';
    if (subEl) {
      subEl.textContent = `${state.orders.length} total ${state.orders.length === 1 ? 'order' : 'orders'} · Show token at stall counter`;
    }

    listEl.innerHTML = state.orders
      .map((order) => (order.source === 'vendor' ? vendorCard(order) : mockCard(order)))
      .join('');
  }

  function afterChange() {
    App.reloadOrders();
    renderOrdersList();
  }

  document.addEventListener('click', (e) => {
    const toggleCollectedBtn = e.target.closest('[data-toggle-collected]');
    if (toggleCollectedBtn) {
      if (!Store || !state.user) return;
      const res = Store.toggleMockCollected(toggleCollectedBtn.dataset.toggleCollected, state.user.email);
      if (!res.ok) {
        showToast(res.error);
      } else {
        showToast(res.order.status === 'collected' ? `${res.order.token} marked collected` : `${res.order.token} reopened`);
      }
      afterChange();
      return;
    }

    const cancelBtn = e.target.closest('[data-cancel-order]');
    if (cancelBtn) {
      if (!Store || !state.user) return;
      const res = Store.transitionOrder(
        cancelBtn.dataset.cancelOrder,
        'cancelled',
        { type: 'student', email: state.user.email },
        'Cancelled by student'
      );
      showToast(res.ok ? `${res.order.token} cancelled` : res.error);
      afterChange();
      return;
    }

    const detailBtn = e.target.closest('[data-order-detail]');
    if (detailBtn) {
      const ord = state.orders.find((o) => o.id === detailBtn.dataset.orderDetail);
      if (ord) {
        let override = findSwapOfferMeal(ord.mealId);
        if (ord.source === 'vendor') {
          // The vendor may have changed or removed the item; fall back to the order's own copy.
          override = (Store && Store.getVendorMeal(ord.mealId)) || {
            id: ord.mealId,
            name: ord.dish,
            fullName: ord.dish,
            stall: ord.stall,
            price: ord.unitPrice || ord.total,
            prepTime: 'Fresh 3-5m',
            servingText: '1 serving',
            location: ord.stall,
            walkTime: 'Ask at the counter',
            fromLandmark: '',
            directions: 'Show your pass at ' + ord.stall + '.',
            image: ord.image,
            source: 'vendor',
            isOpen: false,
            isAvailable: false
          };
        }
        state.selectedMealId = ord.mealId;
        state.selectedMealOverride = override;
        state.editingOrderId = ord.id;
        state.qty = ord.qty || 1;
        state.selectedAddons = new Set(ord.addonIds || []);
        saveOrderDraft();
        navigate('order');
      }
    }
  });

  document.getElementById('btn-clear-collected')?.addEventListener('click', () => {
    if (!Store || !state.user) return;
    const hidden = Store.hideFinishedForStudent(state.user.email);
    if (hidden === 0) {
      showToast('No finished orders to clear');
      return;
    }
    afterChange();
    showToast('Cleared finished orders');
  });

  document.getElementById('btn-close-orders-summary')?.addEventListener('click', () => {
    document.getElementById('orders-summary')?.classList.add('hidden');
  });

  function showOrdersWithSkeleton() {
    window.MakanSkeleton?.show('view-orders');
    renderOrdersList();
    window.MakanSkeleton?.reveal(
      'view-orders',
      document.querySelector('#orders-list .order-list-thumb'),
      240
    );
  }

  showOrdersWithSkeleton();
  App.register('orders', showOrdersWithSkeleton);
  // Live updates from the vendor's tab re-render without the skeleton flash.
  App.register('orders:live', renderOrdersList);
})();
