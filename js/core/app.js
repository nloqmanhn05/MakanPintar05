/* ==========================================================================
   MakanPintar: Shared App Core (Multi-Page + Single-Page Safe)
   Provides window.MakanApp for explore.js, swap.js, order.js, and orders.js
   ========================================================================== */

(function () {
  'use strict';

  const DATA = window.MAKAN_DATA;

  const PAGE_MAP = {
    explore: 'index.html',
    swap: 'index.html#swap',
    order: 'index.html#order',
    orders: 'index.html#orders',
    profile: 'index.html#profile',
    signin: 'index.html#signin',
    signup: 'index.html#signup',
    'reset-password': 'index.html#reset-password',
    'forgot-password': 'index.html#forgot-password',
    stalls: 'index.html#stalls',
    welcome: 'index.html#welcome'
  };
  // Auth views hide the bottom navigation.
  const AUTH_VIEWS = ['signin', 'signup', 'reset-password', 'forgot-password', 'welcome'];
  const Auth = window.MakanAuth || null;
  const Store = window.MakanStore || null;

  // index.html is the student app. Vendors and admins have their own pages.
  const sessionAtLoad = Auth ? Auth.getValidSessionUser() : null;
  if (sessionAtLoad && sessionAtLoad.role !== 'Student') {
    window.location.replace(Auth.homeFor(sessionAtLoad.role));
    return;
  }

  function loadJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function saveJson(key, val) {
    try {
      if (val === null) localStorage.removeItem(key);
      else localStorage.setItem(key, JSON.stringify(val));
    } catch {
      // Ignore storage quota errors
    }
  }

  function loadSession(key, fallback) {
    try {
      const raw = sessionStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function saveSession(key, val) {
    try {
      if (val === null) sessionStorage.removeItem(key);
      else sessionStorage.setItem(key, JSON.stringify(val));
    } catch {
      // Ignore storage errors
    }
  }

  // Orders are shared by every tab (js/core/store.js); a student only sees their own.
  function loadInitialOrders(user) {
    if (!Store || !user || user.role !== 'Student') return [];
    Store.migrateLegacyOrders(user.email);
    return Store.ordersForStudent(user.email);
  }

  function detectCurrentView() {
    if (document.getElementById('view-explore')) return 'explore';
    if (document.getElementById('view-swap')) return 'swap';
    if (document.getElementById('view-order')) return 'order';
    if (document.getElementById('view-orders')) return 'orders';
    if (document.getElementById('view-profile')) return 'profile';
    return 'explore';
  }

  const orderDraft = loadSession('mp_order_draft', null) || {};

  const state = {
    view: detectCurrentView(),
    previousView: loadSession('mp_prev_view', 'explore'),
    location: localStorage.getItem('mp_location') || DATA.locations[0],
    searchQuery: '',
    maxBudget: 999,
    promoIndex: 0,
    swapFoodQuery: '',
    swapMaxBudget: null,
    swapGroupId: 'ice',
    swapSort: loadSession('mp_swap_sort', 'best'),
    swapLayout: loadSession('mp_swap_layout', 'list'),
    selectedMealId: orderDraft.selectedMealId || 'rice-egg-greens',
    selectedMealOverride: orderDraft.selectedMealOverride || null,
    editingOrderId: orderDraft.editingOrderId || null,
    qty: orderDraft.qty || 1,
    selectedAddons: new Set(orderDraft.addonIds || []),
    orders: [],
    user: Auth ? sessionAtLoad : loadJson('mp_user', null)
  };
  state.orders = loadInitialOrders(state.user);

  function reloadOrders() {
    state.orders = loadInitialOrders(state.user);
    renderActivePassUI();
  }

  function isOpenOrder(order) {
    return Store ? Store.isOpenStatus(order.status) : order.status === 'active';
  }

  function saveOrderDraft() {
    saveSession('mp_order_draft', {
      selectedMealId: state.selectedMealId,
      selectedMealOverride: state.selectedMealOverride,
      editingOrderId: state.editingOrderId,
      qty: state.qty,
      addonIds: Array.from(state.selectedAddons)
    });
  }

  function formatRM(amount, withSpace = false) {
    return (withSpace ? 'RM ' : 'RM') + Number(amount).toFixed(2);
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function findSwapOfferMeal(offerId) {
    for (const group of DATA.swapCatalog || []) {
      const offer = group.offers.find((o) => o.id === offerId);
      if (offer) {
        return {
          id: offer.id,
          name: group.itemName,
          fullName: group.itemName,
          stall: offer.stall,
          price: offer.price,
          prepTime: offer.prepTime,
          servingText: offer.servingText,
          location: offer.location,
          walkTime: offer.walkTime,
          fromLandmark: offer.fromLandmark,
          directions: offer.directions,
          image: group.image
        };
      }
    }
    return null;
  }

  function getMealById(id) {
    if (state.selectedMealOverride && state.selectedMealOverride.id === id) {
      return state.selectedMealOverride;
    }
    return DATA.meals.find((m) => m.id === id)
      || findSwapOfferMeal(id)
      || (Store && Store.getVendorMeal(id))
      || DATA.meals[4];
  }

  let toastTimer = null;
  function showToast(message) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = message;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2400);
  }

  const viewHooks = {};
  function register(name, onRender) {
    viewHooks[name] = onRender;
  }

  function refreshView(name) {
    if (typeof viewHooks[name] === 'function') viewHooks[name]();
  }

  // Signed-out visitors can only open onboarding and the sign-in screens (js/core/gate.js).
  const Gate = window.MakanGate;
  const PUBLIC_VIEWS = Gate.PUBLIC_VIEWS;
  const resolveView = Gate.resolveView;

  function navigate(viewName) {
    const gate = resolveView(viewName, state.user);
    if (gate.saveTarget && Auth) Auth.setPostLoginTarget(gate.saveTarget);
    viewName = gate.view;

    if (['explore', 'swap', 'orders', 'profile', 'stalls'].includes(state.view) && viewName !== state.view) {
      saveSession('mp_prev_view', state.view);
      state.previousView = state.view;
    }

    const targetEl = document.getElementById('view-' + viewName);
    if (targetEl) {
      const isAuthView = AUTH_VIEWS.includes(viewName);
      document.getElementById('app-shell')?.classList.toggle('auth-mode', isAuthView);
      state.view = viewName;
      document.querySelectorAll('.view').forEach((v) => v.classList.remove('active'));
      targetEl.classList.add('active');
      // The order page belongs to the My Order tab.
      const activeNavKey = viewName === 'order' ? 'orders' : viewName;
      document.querySelectorAll('.nav-tab').forEach((tab) => {
        tab.classList.toggle('active', !isAuthView && tab.dataset.nav === activeNavKey);
      });
      refreshView(viewName);
      const mainEl = targetEl.querySelector('.view-main');
      if (mainEl) mainEl.scrollTop = 0;
      return;
    }

    const page = PAGE_MAP[viewName];
    if (page) window.location.href = page;
  }

  function openMealOrder(mealId, overrideMeal = null) {
    state.selectedMealId = mealId;
    state.selectedMealOverride = overrideMeal;
    state.editingOrderId = null;
    state.qty = 1;
    state.selectedAddons.clear();
    saveOrderDraft();
    const routeBox = document.getElementById('route-toggle');
    if (routeBox) {
      routeBox.classList.remove('open');
      routeBox.setAttribute('aria-expanded', 'false');
    }
    navigate('order');
  }

  function renderActivePassUI() {
    const badge = document.getElementById('nav-order-badge');
    if (!badge) return;
    const activeOrders = state.orders.filter(isOpenOrder);
    if (activeOrders.length > 0) {
      badge.classList.add('visible');
      badge.textContent = String(activeOrders.length);
    } else {
      badge.classList.remove('visible');
    }
  }

  function openOrderModal(pass) {
    const modal = document.getElementById('order-modal');
    if (!modal) return;
    document.getElementById('modal-token').textContent = pass.token;
    document.getElementById('modal-summary').textContent = pass.qty + 'x · ' + pass.totalText;
    const token = `<strong>${escapeHtml(pass.token)}</strong>`;
    const stall = escapeHtml(pass.stall);
    let desc = `Show pass ${token} at ${stall} counter to collect and pay.`;
    let title = 'Order Confirmed!';
    let kicker = 'ORDER PASS CREATED';
    if (pass.source === 'vendor') {
      const byStatus = {
        pending: ['Order Sent!', 'WAITING FOR STALL', `${stall} will accept pass ${token} soon. We'll tell you when it's ready.`],
        accepted: ['Order Accepted', 'ACCEPTED', `${stall} accepted pass ${token}. It will be prepared soon.`],
        preparing: ['Being Prepared', 'PREPARING', `${stall} is preparing pass ${token}.`],
        ready: ['Ready to Collect', 'READY', `Show pass ${token} at ${stall} counter to collect and pay.`],
        collected: ['Collected', 'DONE', `Pass ${token} was collected. Enjoy your meal!`],
        rejected: ['Order Rejected', 'REJECTED', `${stall} rejected pass ${token}: ${escapeHtml(pass.reason || 'no reason given')}.`],
        cancelled: ['Order Cancelled', 'CANCELLED', `Pass ${token} was cancelled: ${escapeHtml(pass.reason || 'no reason given')}.`]
      };
      const info = byStatus[pass.status];
      if (info) [title, kicker, desc] = info;
    }
    const titleEl = document.getElementById('modal-order-title');
    if (titleEl) titleEl.textContent = title;
    const kickerEl = modal.querySelector('.modal-kicker');
    if (kickerEl) kickerEl.textContent = kicker;
    document.getElementById('modal-order-desc').innerHTML = desc;
    modal.classList.add('open');
  }

  function closeOrderModal() {
    document.getElementById('order-modal')?.classList.remove('open');
  }

  function closeSheetModal() {
    document.getElementById('sheet-modal')?.classList.remove('open');
  }

  // Shared global navigation & modal events
  document.addEventListener('click', (e) => {
    const navBtn = e.target.closest('[data-nav]');
    if (navBtn) {
      e.preventDefault();
      navigate(navBtn.dataset.nav);
      return;
    }

    const eyeBtn = e.target.closest('[data-toggle-pass]');
    if (eyeBtn) {
      const input = document.getElementById(eyeBtn.dataset.togglePass);
      const icon = eyeBtn.querySelector('.material-symbols-outlined');
      if (input && icon) {
        const showing = input.type === 'text';
        input.type = showing ? 'password' : 'text';
        icon.textContent = showing ? 'visibility_off' : 'visibility';
      }
    }
  });

  document.getElementById('btn-modal-keep')?.addEventListener('click', () => {
    closeOrderModal();
    navigate('orders');
  });
  document.getElementById('btn-modal-explore')?.addEventListener('click', () => {
    closeOrderModal();
    navigate('explore');
  });
  document.getElementById('order-modal')?.addEventListener('click', (e) => {
    if (e.target.id === 'order-modal') closeOrderModal();
  });

  document.getElementById('btn-sheet-close')?.addEventListener('click', closeSheetModal);
  document.getElementById('sheet-modal')?.addEventListener('click', (e) => {
    if (e.target.id === 'sheet-modal') closeSheetModal();
  });

  renderActivePassUI();

  function applyHashView() {
    const hashView = window.location.hash.replace('#', '').trim();
    if (hashView && document.getElementById('view-' + hashView)) {
      navigate(hashView);
    } else if (!state.user) {
      navigate('welcome');
    }
  }

  // Signed out: open onboarding (or the requested sign-in screen) right away, so Explore never shows.
  if (!state.user && document.getElementById('view-welcome')) {
    const hashView = window.location.hash.replace('#', '').trim();
    navigate(hashView && document.getElementById('view-' + hashView) ? hashView : 'welcome');
  }

  window.addEventListener('hashchange', applyHashView);
  setTimeout(() => {
    if (state.user) applyHashView();
  }, 0);

  // Sign out and remove per-device preferences so the next person starts clean.
  // Shared data (accounts, stalls, menus, orders) and campus location are kept:
  // orders belong to their student and come back on the next sign-in.
  function logout() {
    state.user = null;
    if (Auth) Auth.clearSession();
    else saveJson('mp_user', null);
    ['mp_diet', 'mp_notif'].forEach((key) => saveJson(key, null));
    saveSession('mp_order_draft', null);
    state.orders = [];
    state.editingOrderId = null;
    state.selectedAddons.clear();
    state.qty = 1;
    renderActivePassUI();
    navigate('welcome');
  }

  const ORDER_STATUS_TOAST = {
    accepted: (o) => o.token + ' accepted by ' + o.stall,
    preparing: (o) => o.token + ' is being prepared',
    ready: (o) => o.token + ' is ready! Collect at ' + o.stall + ' counter',
    rejected: (o) => o.token + ' was rejected: ' + (o.reason || 'no reason given'),
    cancelled: (o) => o.token + ' was cancelled: ' + (o.reason || 'no reason given')
  };

  // Toast the most important status change made by a vendor (or admin) in another tab.
  function announceOrderChanges(before, after) {
    const prev = new Map(before.map((o) => [o.id, o.status]));
    const changed = after.filter((o) => o.source === 'vendor' && prev.has(o.id) && prev.get(o.id) !== o.status);
    const pick = changed.find((o) => o.status === 'ready')
      || changed.find((o) => o.status === 'rejected' || o.status === 'cancelled')
      || changed[0];
    if (pick && ORDER_STATUS_TOAST[pick.status]) showToast(ORDER_STATUS_TOAST[pick.status](pick));
  }

  // Keep tabs in sync. The session is per tab, so other tabs only change shared data:
  // accounts (e.g. a suspension), stalls, menus and orders.
  window.addEventListener('storage', (e) => {
    const k = e.key;
    if (k === null || k === 'mp_users') {
      const wasSignedIn = Boolean(state.user);
      state.user = Auth ? Auth.getValidSessionUser() : loadJson('mp_user', null);
      if (wasSignedIn && !state.user) {
        state.orders = [];
        renderActivePassUI();
        showToast('Your account has been suspended. You are signed out.');
      }
      // Signed out by a suspension: the gate sends this tab back to onboarding.
      if (!state.user) {
        if (!PUBLIC_VIEWS.includes(state.view)) navigate('welcome');
      } else {
        refreshView('profile');
        refreshView('explore');
      }
    }
    if (k === null || k === 'mp_orders' || k === 'mp_users') {
      const before = state.orders;
      state.orders = loadInitialOrders(state.user);
      announceOrderChanges(before, state.orders);
      renderActivePassUI();
    }
    if (k === null || ['mp_users', 'mp_stalls', 'mp_menu_items', 'mp_orders'].includes(k)) {
      // A view can register "<name>:live" for a lighter re-render without the skeleton.
      ['explore', 'stalls', 'orders', 'order'].forEach((name) => {
        if (state.view !== name) return;
        refreshView(viewHooks[name + ':live'] ? name + ':live' : name);
      });
    }
  });

  // The demo vendor account is created asynchronously (password hashing); show its stall once ready.
  if (window.MakanAuthReady && typeof window.MakanAuthReady.then === 'function') {
    window.MakanAuthReady.then(() => {
      if (state.view === 'explore' || state.view === 'stalls') refreshView(state.view);
    });
  }

  function startExpressiveLoader(container) {
    if (!container) return () => {};
    const SAMPLES = 48;
    const CX = 12;
    const CY = 12;
    const R = 9.5; // ~0.79 active shape ratio inside 24px viewBox

    function sampleShape(radiusFn) {
      const pts = [];
      for (let i = 0; i < SAMPLES; i++) {
        const theta = (i / SAMPLES) * Math.PI * 2;
        const r = radiusFn(theta);
        pts.push([CX + r * Math.cos(theta), CY + r * Math.sin(theta)]);
      }
      return pts;
    }

    const shapes = [
      sampleShape(() => R),
      sampleShape((t) => 8.2 + 1.7 * Math.cos(4 * t)),
      sampleShape((t) => {
        const c = Math.abs(Math.cos(t));
        const s = Math.abs(Math.sin(t));
        return 8.8 / Math.pow(Math.pow(c, 1.35) + Math.pow(s, 1.35), 1 / 1.35);
      }),
      sampleShape((t) => 8.1 + 1.8 * Math.cos(7 * t)),
      sampleShape((t) => 8.6 + 1.1 * Math.cos(5 * t)),
      sampleShape((t) => 8.2 + 1.6 * Math.cos(6 * t)),
      sampleShape((t) => (10.2 * 6.8) / Math.hypot(6.8 * Math.cos(t), 10.2 * Math.sin(t)))
    ];

    function toPath(pts) {
      return pts
        .map((p, idx) => `${idx === 0 ? 'M' : 'L'}${p[0].toFixed(2)} ${p[1].toFixed(2)}`)
        .join(' ') + ' Z';
    }

    function springEase(t) {
      return 1 - Math.exp(-6.5 * t) * Math.cos(7.5 * t);
    }

    container.innerHTML = `<span class="m3-expressive-loader" aria-hidden="true"><svg viewBox="0 0 24 24"><path fill="currentColor" d="${toPath(shapes[0])}"></path></svg></span>`;
    const pathEl = container.querySelector('path');

    let fromIdx = 0;
    let toIdx = 1;
    let start = performance.now();
    const MORPH_MS = 380;
    let rafId = 0;
    let stopped = false;

    function tick(now) {
      if (stopped || !pathEl) return;
      const elapsed = now - start;
      const t = Math.min(1, elapsed / MORPH_MS);
      const k = springEase(t);

      const a = shapes[fromIdx];
      const b = shapes[toIdx];
      const blended = a.map((pt, i) => [
        pt[0] + (b[i][0] - pt[0]) * k,
        pt[1] + (b[i][1] - pt[1]) * k
      ]);
      pathEl.setAttribute('d', toPath(blended));

      if (t >= 1) {
        fromIdx = toIdx;
        toIdx = (toIdx + 1) % shapes.length;
        start = now;
      }
      rafId = requestAnimationFrame(tick);
    }

    rafId = requestAnimationFrame(tick);
    return function stop() {
      stopped = true;
      cancelAnimationFrame(rafId);
    };
  }

  window.MakanApp = {
    DATA,
    state,
    loadJson,
    saveJson,
    loadSession,
    saveSession,
    saveOrderDraft,
    formatRM,
    escapeHtml,
    findSwapOfferMeal,
    getMealById,
    showToast,
    register,
    refreshView,
    navigate,
    openMealOrder,
    renderActivePassUI,
    openOrderModal,
    closeOrderModal,
    closeSheetModal,
    logout,
    reloadOrders,
    isOpenOrder,
    PUBLIC_VIEWS,
    resolveView,
    startExpressiveLoader
  };
})();
