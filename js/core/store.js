/* ==========================================================================
   MakanPintar: Shared Data Store (client-only prototype, no DOM)
   Stalls, vendor menu items and orders, shared by every tab through localStorage.
   Enforces stall approval, the order status flow and the suspension rules.
   Exposes window.MakanStore. Load after data.js and auth-store.js.
   ========================================================================== */
(function () {
  'use strict';

  const Auth = window.MakanAuth || null;
  const DATA = window.MAKAN_DATA || { locations: [], meals: [] };

  const KEY_STALLS = 'mp_stalls';
  const KEY_MENU = 'mp_menu_items';
  const KEY_ORDERS = 'mp_orders';
  const KEY_LEGACY_PASS = 'mp_active_pass';
  const KEY_SEEDED = 'mp_demo_seed';
  const KEY_FEEDBACK = 'mp_feedback';
  const KEY_ADMIN_ACTIONS = 'mp_admin_last_action';
  const KEY_EVENTS = 'mp_events';
  const KEY_EVENTS_SEEDED = 'mp_events_seed';

  const SUSPENDED_REASON = 'Account suspended';

  /* ---------- Storage helpers ---------- */

  function loadList(key) {
    try {
      const parsed = JSON.parse(localStorage.getItem(key) || '[]');
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function saveList(key, list) {
    try {
      localStorage.setItem(key, JSON.stringify(list));
    } catch {
      // Ignore storage quota errors
    }
  }

  function newId(prefix) {
    return prefix + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);
  }

  function lower(str) {
    return String(str || '').trim().toLowerCase();
  }

  function fail(error) {
    return { ok: false, error };
  }

  function formatRM(amount) {
    return 'RM' + Number(amount || 0).toFixed(2);
  }

  // A plain plate icon, used when a vendor item has no photo.
  const PLACEHOLDER_IMAGE = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 120">' +
      '<rect width="160" height="120" fill="#e8f8ee"/>' +
      '<circle cx="80" cy="60" r="34" fill="#ffffff" stroke="#9ff5bf" stroke-width="4"/>' +
      '<circle cx="80" cy="60" r="20" fill="#f0faf3"/>' +
      '<rect x="30" y="34" width="5" height="52" rx="2.5" fill="#00b14f"/>' +
      '<rect x="125" y="34" width="5" height="52" rx="2.5" fill="#00b14f"/>' +
    '</svg>'
  );

  /* ---------- Users (read through MakanAuth) ---------- */

  function findUser(email) {
    return Auth ? Auth.findUser(email) : null;
  }

  function isUserActive(email) {
    const user = findUser(email);
    return Boolean(user) && (!Auth || Auth.statusOf(user) === 'active');
  }

  /* ==================================================================== */
  /* Stalls                                                               */
  /* ==================================================================== */

  // Status: pending -> approved | rejected; rejected -> pending (resubmit);
  // approved -> suspended (vendor suspended) -> approved (vendor reactivated).

  // Older stalls have no statusHistory; derive one so the Statistics lines are exact.
  function normalizeStall(stall) {
    if (Array.isArray(stall.statusHistory) && stall.statusHistory.length) return stall;
    const born = stall.createdAt || Date.now();
    const history = [{ status: 'pending', at: born }];
    if (stall.status && stall.status !== 'pending') {
      history.push({ status: stall.status, at: stall.updatedAt || born });
    }
    return { ...stall, statusHistory: history };
  }

  function listStalls() {
    return loadList(KEY_STALLS).map(normalizeStall);
  }

  // The stall's status on a given date, or null when it did not exist yet.
  function stallStatusAt(stall, ts) {
    let status = null;
    (stall.statusHistory || []).forEach((h) => {
      if (h.at <= ts) status = h.status;
    });
    return status;
  }

  function getStall(id) {
    return listStalls().find((s) => s.id === id) || null;
  }

  function getStallByVendor(email) {
    const key = lower(email);
    return listStalls().find((s) => lower(s.vendorEmail) === key) || null;
  }

  function writeStall(stall) {
    const stalls = listStalls();
    const idx = stalls.findIndex((s) => s.id === stall.id);
    const previous = idx === -1 ? null : stalls[idx];

    // Record every status change so Statistics can plot real lines over time.
    let history = (previous && previous.statusHistory) || [];
    if (!previous) {
      history = [{ status: stall.status || 'pending', at: stall.createdAt || Date.now() }];
    } else if (previous.status !== stall.status) {
      history = history.concat({ status: stall.status, at: stall.updatedAt || Date.now() });
    }
    const next = { ...stall, statusHistory: history };

    if (idx === -1) stalls.push(next);
    else stalls[idx] = next;
    saveList(KEY_STALLS, stalls);
    return next;
  }

  // Students only ever see approved stalls whose vendor account is active.
  function isStallPublic(stall) {
    return Boolean(stall) && stall.status === 'approved' && isUserActive(stall.vendorEmail);
  }

  function listPublicStalls() {
    return listStalls().filter(isStallPublic);
  }

  const OPTIONAL_STALL_FIELDS = ['cuisine', 'openingHours', 'phone'];

  function cleanStallInput(input) {
    const data = {
      name: String(input.name || '').trim(),
      location: String(input.location || '').trim(),
      stallNo: String(input.stallNo || '').trim(),
      description: String(input.description || '').trim()
    };
    // Optional fields are only present when the caller sent them.
    OPTIONAL_STALL_FIELDS.forEach((key) => {
      if (input[key] !== undefined) data[key] = String(input[key] || '').trim().replace(/\s+/g, ' ');
    });
    return data;
  }

  function validateStallInput(data) {
    if (data.name.length < 2) return 'Please enter your stall name.';
    if (data.name.length > 60) return 'Stall name must be 60 characters or fewer.';
    if (!DATA.locations.includes(data.location)) return 'Please choose a campus cafeteria.';
    if (!data.stallNo) return 'Please enter your stall number.';
    if (data.stallNo.length > 10) return 'Stall number must be 10 characters or fewer.';
    if (data.description.length > 200) return 'Description must be 200 characters or fewer.';
    if (data.cuisine && data.cuisine.length > 30) return 'Cuisine must be 30 characters or fewer.';
    if (data.openingHours && data.openingHours.length > 40) return 'Opening hours must be 40 characters or fewer.';
    if (data.phone && (data.phone.length > 20 || !/^[0-9+\- ]+$/.test(data.phone))) {
      return 'Phone can only use digits, +, - and spaces (20 characters max).';
    }
    return null;
  }

  function registerStall(vendorEmail, input) {
    const vendor = findUser(vendorEmail);
    if (!vendor || vendor.role !== 'Vendor') return fail('Only vendor accounts can register a stall.');
    if (getStallByVendor(vendorEmail)) return fail('You already registered a stall.');
    const data = cleanStallInput(input);
    const error = validateStallInput(data);
    if (error) return fail(error);
    const now = Date.now();
    const stall = writeStall({
      id: newId('stall'),
      vendorEmail: vendor.email,
      cuisine: '',
      openingHours: '',
      phone: '',
      ...data,
      isOpen: false,
      status: 'pending',
      rejectReason: '',
      createdAt: now,
      updatedAt: now
    });
    return { ok: true, stall };
  }

  // A rejected stall goes back into the approval queue when the vendor saves it.
  function updateStallDetails(stallId, vendorEmail, input) {
    const stall = getStall(stallId);
    if (!stall || lower(stall.vendorEmail) !== lower(vendorEmail)) return fail('Stall not found.');
    if (stall.status === 'suspended') return fail('This stall is suspended.');
    const data = cleanStallInput(input);
    const error = validateStallInput(data);
    if (error) return fail(error);
    const next = { ...stall, ...data, updatedAt: Date.now() };
    if (stall.status === 'rejected') {
      next.status = 'pending';
      next.rejectReason = '';
    }
    return { ok: true, stall: writeStall(next), resubmitted: stall.status === 'rejected' };
  }

  function setStallOpen(stallId, vendorEmail, isOpen) {
    const stall = getStall(stallId);
    if (!stall || lower(stall.vendorEmail) !== lower(vendorEmail)) return fail('Stall not found.');
    if (stall.status !== 'approved') return fail('Your stall must be approved first.');
    return { ok: true, stall: writeStall({ ...stall, isOpen: Boolean(isOpen), updatedAt: Date.now() }) };
  }

  function approveStall(stallId) {
    const stall = getStall(stallId);
    if (!stall) return fail('Stall not found.');
    if (stall.status !== 'pending') return fail('Only pending stalls can be approved.');
    return {
      ok: true,
      stall: writeStall({ ...stall, status: 'approved', rejectReason: '', isOpen: true, updatedAt: Date.now() })
    };
  }

  function rejectStall(stallId, reason) {
    const stall = getStall(stallId);
    const why = String(reason || '').trim();
    if (!stall) return fail('Stall not found.');
    if (stall.status !== 'pending') return fail('Only pending stalls can be rejected.');
    if (!why) return fail('Please give a reason so the vendor can fix it.');
    return {
      ok: true,
      stall: writeStall({ ...stall, status: 'rejected', rejectReason: why.slice(0, 200), isOpen: false, updatedAt: Date.now() })
    };
  }

  // Today's numbers for one stall. Revenue counts collected orders only, like computeStats.
  function statsForStall(stallId) {
    const since = startOfToday();
    const stats = { today: 0, open: 0, collected: 0, revenue: 0 };
    ordersForStall(stallId).forEach((o) => {
      if (isOpenStatus(o.status)) stats.open += 1;
      if (o.createdAt < since) return;
      stats.today += 1;
      if (o.status === 'collected') {
        stats.collected += 1;
        stats.revenue += o.total;
      }
    });
    stats.revenue = Math.round(stats.revenue * 100) / 100;
    return stats;
  }

  /* ---------- Admin last action (one record per admin) ---------- */

  function loadActionMap() {
    try {
      const parsed = JSON.parse(localStorage.getItem(KEY_ADMIN_ACTIONS) || '{}');
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
    } catch {
      return {};
    }
  }

  function recordAdminAction(email, text) {
    const key = lower(email);
    const label = String(text || '').trim().slice(0, 120);
    if (!key || !label) return null;
    const map = loadActionMap();
    map[key] = { text: label, at: Date.now() };
    try { localStorage.setItem(KEY_ADMIN_ACTIONS, JSON.stringify(map)); } catch { /* ignore */ }
    return map[key];
  }

  function getLastAdminAction(email) {
    return loadActionMap()[lower(email)] || null;
  }

  function stallLocationText(stall) {
    return stall.location + (stall.stallNo ? ' · Stall ' + stall.stallNo : '');
  }

  /* ==================================================================== */
  /* Menu items                                                           */
  /* ==================================================================== */

  function listAllMenuItems() {
    return loadList(KEY_MENU);
  }

  function listMenuItems(stallId) {
    return listAllMenuItems().filter((m) => m.stallId === stallId);
  }

  function getMenuItem(id) {
    return listAllMenuItems().find((m) => m.id === id) || null;
  }

  function cleanMenuInput(input) {
    return {
      name: String(input.name || '').trim(),
      description: String(input.description || '').trim(),
      price: Math.round(Number(input.price) * 100) / 100,
      prepTime: String(input.prepTime || '').trim() || 'Fresh 3-5m',
      image: String(input.image || '').trim()
    };
  }

  function validateMenuInput(data) {
    if (!data.name) return 'Please enter the item name.';
    if (data.name.length > 60) return 'Item name must be 60 characters or fewer.';
    if (!Number.isFinite(data.price) || data.price <= 0) return 'Price must be more than RM0.00.';
    if (data.price > 100) return 'Price must be RM100.00 or less.';
    if (data.description.length > 120) return 'Description must be 120 characters or fewer.';
    if (data.prepTime.length > 20) return 'Prep time must be 20 characters or fewer.';
    if (data.image && !/^https:\/\//i.test(data.image)) return 'Image link must start with https://';
    return null;
  }

  function vendorOwnsApprovedStall(stallId, vendorEmail) {
    const stall = getStall(stallId);
    if (!stall || lower(stall.vendorEmail) !== lower(vendorEmail)) return fail('Stall not found.');
    if (stall.status !== 'approved') return fail('Your stall must be approved first.');
    return { ok: true, stall };
  }

  function addMenuItem(stallId, vendorEmail, input) {
    const check = vendorOwnsApprovedStall(stallId, vendorEmail);
    if (!check.ok) return check;
    const data = cleanMenuInput(input);
    const error = validateMenuInput(data);
    if (error) return fail(error);
    const item = { id: newId('mi'), stallId, ...data, createdAt: Date.now() };
    const items = listAllMenuItems();
    items.push(item);
    saveList(KEY_MENU, items);
    return { ok: true, item };
  }

  function updateMenuItem(itemId, vendorEmail, input) {
    const items = listAllMenuItems();
    const idx = items.findIndex((m) => m.id === itemId);
    if (idx === -1) return fail('Menu item not found.');
    const check = vendorOwnsApprovedStall(items[idx].stallId, vendorEmail);
    if (!check.ok) return check;
    const data = cleanMenuInput(input);
    const error = validateMenuInput(data);
    if (error) return fail(error);
    items[idx] = { ...items[idx], ...data };
    saveList(KEY_MENU, items);
    return { ok: true, item: items[idx] };
  }

  function deleteMenuItem(itemId, vendorEmail) {
    const items = listAllMenuItems();
    const item = items.find((m) => m.id === itemId);
    if (!item) return fail('Menu item not found.');
    const check = vendorOwnsApprovedStall(item.stallId, vendorEmail);
    if (!check.ok) return check;
    saveList(KEY_MENU, items.filter((m) => m.id !== itemId));
    return { ok: true };
  }

  // A vendor item in the same shape as DATA.meals, for Explore and the order page.
  function toMeal(item, stall) {
    return {
      id: item.id,
      name: item.name,
      fullName: item.name,
      stall: stall.name,
      stallId: stall.id,
      price: item.price,
      section: 'explore',
      badge: 'Campus Vendor',
      prepTime: item.prepTime || 'Fresh 3-5m',
      servingText: item.description || '1 serving',
      location: stallLocationText(stall),
      walkTime: 'Ask at the counter',
      fromLandmark: '',
      directions: stall.description
        ? stall.description
        : 'Find ' + stall.name + ' at ' + stallLocationText(stall) + '.',
      verifiedDate: 'Today',
      image: item.image || PLACEHOLDER_IMAGE,
      source: 'vendor',
      isOpen: Boolean(stall.isOpen),
      isAvailable: isStallPublic(stall)
    };
  }

  // Menu items of every public stall, as meals.
  function listPublicMeals() {
    const stalls = listPublicStalls();
    const byId = new Map(stalls.map((s) => [s.id, s]));
    return listAllMenuItems()
      .filter((m) => byId.has(m.stallId))
      .map((m) => toMeal(m, byId.get(m.stallId)));
  }

  // Returns the meal even when its stall is hidden, flagged with isAvailable=false.
  function getVendorMeal(itemId) {
    const item = getMenuItem(itemId);
    if (!item) return null;
    const stall = getStall(item.stallId);
    return stall ? toMeal(item, stall) : null;
  }

  // Public stalls with their items, for the Campus Stalls page.
  function listPublicStallsWithItems() {
    const items = listAllMenuItems();
    return listPublicStalls().map((stall) => ({
      ...stall,
      locationText: stallLocationText(stall),
      items: items.filter((m) => m.stallId === stall.id)
    }));
  }

  /* ==================================================================== */
  /* Orders                                                               */
  /* ==================================================================== */

  // Mock-stall orders (source 'mock') keep the old flow: active <-> collected, set by the student.
  // Vendor-stall orders (source 'vendor') follow this table. Anything else is rejected.
  const TRANSITIONS = {
    vendor: {
      pending: ['accepted', 'rejected'],
      accepted: ['preparing', 'cancelled'],
      preparing: ['ready', 'cancelled'],
      ready: ['collected']
    },
    student: {
      pending: ['cancelled']
    }
  };

  const NEEDS_REASON = ['rejected', 'cancelled'];
  const OPEN_STATUSES = ['active', 'pending', 'accepted', 'preparing', 'ready'];
  const FINISHED_STATUSES = ['collected', 'rejected', 'cancelled'];

  function isOpenStatus(status) {
    return OPEN_STATUSES.includes(status);
  }

  // Old passes may hold other token shapes. Deterministic, so every read gives the same token.
  function normalizeToken(token, seed) {
    if (/^M\d{2,3}$/.test(String(token || ''))) return token;
    const digits = String(token || '').replace(/\D/g, '');
    if (digits.length >= 2) return 'M' + digits.slice(-2);
    let sum = 0;
    String(seed || '').split('').forEach((c) => { sum = (sum * 31 + c.charCodeAt(0)) % 9973; });
    return 'M' + String(10 + (sum % 90));
  }

  function parseTotal(order) {
    if (typeof order.total === 'number') return order.total;
    const n = parseFloat(String(order.totalText || '').replace(/[^0-9.]/g, ''));
    return Number.isFinite(n) ? n : 0;
  }

  // Fills fields that older saved orders do not have.
  function normalizeOrder(o) {
    const source = o.source === 'vendor' ? 'vendor' : 'mock';
    let status = o.status;
    if (source === 'mock' && !['active', 'collected', 'cancelled'].includes(status)) status = 'active';
    return {
      ...o,
      token: normalizeToken(o.token, o.id),
      source,
      status,
      stallId: o.stallId || null,
      studentEmail: o.studentEmail || null,
      reason: o.reason || '',
      history: Array.isArray(o.history) && o.history.length
        ? o.history
        : [{ status, at: o.createdAt || Date.now() }],
      total: parseTotal(o),
      createdAt: o.createdAt || Date.now()
    };
  }

  function listOrders() {
    return loadList(KEY_ORDERS).map(normalizeOrder);
  }

  function saveOrders(orders) {
    saveList(KEY_ORDERS, orders);
  }

  function getOrder(id) {
    return listOrders().find((o) => o.id === id) || null;
  }

  function ordersForStudent(email) {
    const key = lower(email);
    if (!key) return [];
    return listOrders()
      .filter((o) => lower(o.studentEmail) === key && !o.hiddenForStudent)
      .sort((a, b) => b.createdAt - a.createdAt);
  }

  function ordersForStall(stallId) {
    return listOrders()
      .filter((o) => o.stallId === stallId)
      .sort((a, b) => b.createdAt - a.createdAt);
  }

  // Orders saved before accounts were linked belong to the first student who signs in here.
  function migrateLegacyOrders(email) {
    const user = findUser(email);
    if (!user || user.role !== 'Student') return 0;
    const raw = loadList(KEY_ORDERS);
    let moved = 0;
    const next = raw.map((o) => {
      if (o.studentEmail) return o;
      moved += 1;
      return { ...normalizeOrder(o), studentEmail: user.email };
    });

    let legacy = null;
    try { legacy = JSON.parse(localStorage.getItem(KEY_LEGACY_PASS) || 'null'); } catch { legacy = null; }
    if (legacy && legacy.token) {
      const fallbackMeal = DATA.meals[4] || DATA.meals[0] || {};
      next.unshift(normalizeOrder({
        id: 'ord-' + Date.now(),
        token: legacy.token,
        mealId: fallbackMeal.id || 'meal',
        dish: legacy.dish || 'Meal Order',
        stall: legacy.stall || 'Campus Stall',
        qty: legacy.qty || 1,
        addons: [],
        addonIds: [],
        totalText: legacy.totalText || 'RM4.00',
        image: fallbackMeal.image || PLACEHOLDER_IMAGE,
        status: 'active',
        studentEmail: user.email,
        createdAt: Date.now()
      }));
      moved += 1;
      try { localStorage.removeItem(KEY_LEGACY_PASS); } catch { /* ignore */ }
    }

    if (moved > 0) saveOrders(next);
    return moved;
  }

  // Mock stalls have no id, so their name is the key for token uniqueness.
  function stallKeyOf(order) {
    return order.stallId || 'mock:' + lower(order.stall);
  }

  // "M" + 2 digits, unique among the open orders of the same stall.
  function newToken(stallKey, orders) {
    const used = new Set(
      orders.filter((o) => stallKeyOf(o) === stallKey && isOpenStatus(o.status)).map((o) => o.token)
    );
    for (let i = 0; i < 200; i++) {
      const token = 'M' + String(Math.floor(10 + Math.random() * 90));
      if (!used.has(token)) return token;
    }
    for (let n = 100; n < 1000; n++) {
      if (!used.has('M' + n)) return 'M' + n;
    }
    return 'M' + Date.now().toString().slice(-3);
  }

  // input: { studentEmail, meal, qty, addons, addonIds, total }
  function createOrder(input) {
    const student = findUser(input.studentEmail);
    if (!student || student.role !== 'Student') return fail('Only students can place orders.');
    if (!isUserActive(student.email)) return fail(SUSPENDED_REASON + '.');
    const meal = input.meal;
    if (!meal) return fail('Meal not found.');
    const qty = Math.min(10, Math.max(1, Math.round(Number(input.qty) || 1)));

    const isVendor = meal.source === 'vendor';
    let stallId = null;
    if (isVendor) {
      const fresh = getVendorMeal(meal.id);
      if (!fresh || !fresh.isAvailable) return fail('This stall is not available right now.');
      if (!fresh.isOpen) return fail('This stall is closed right now.');
      stallId = fresh.stallId;
    }

    const total = isVendor
      ? Math.round(meal.price * qty * 100) / 100
      : Math.round(Number(input.total) * 100) / 100;
    const orders = listOrders();
    const now = Date.now();
    const status = isVendor ? 'pending' : 'active';
    const order = {
      id: newId('ord'),
      token: '',
      mealId: meal.id,
      dish: meal.name,
      stall: meal.stall,
      stallId,
      source: isVendor ? 'vendor' : 'mock',
      studentEmail: student.email,
      studentName: student.name,
      qty,
      addons: isVendor ? [] : (input.addons || []),
      addonIds: isVendor ? [] : (input.addonIds || []),
      unitPrice: meal.price,
      total,
      totalText: formatRM(total),
      image: meal.image,
      status,
      reason: '',
      history: [{ status, at: now }],
      createdAt: now
    };
    order.token = newToken(stallKeyOf(order), orders);
    orders.unshift(order);
    saveOrders(orders);
    return { ok: true, order };
  }

  // Students can change qty/add-ons of an open mock order, or of a vendor order still pending.
  function updateOrderItems(orderId, studentEmail, input) {
    const orders = listOrders();
    const idx = orders.findIndex((o) => o.id === orderId);
    if (idx === -1) return fail('Order not found.');
    const order = orders[idx];
    if (lower(order.studentEmail) !== lower(studentEmail)) return fail('Order not found.');
    const editable = order.source === 'vendor' ? order.status === 'pending' : order.status === 'active';
    if (!editable) return { ok: true, order, unchanged: true };
    const qty = Math.min(10, Math.max(1, Math.round(Number(input.qty) || 1)));
    const total = order.source === 'vendor'
      ? Math.round((order.unitPrice || 0) * qty * 100) / 100
      : Math.round(Number(input.total) * 100) / 100;
    orders[idx] = {
      ...order,
      qty,
      addons: order.source === 'vendor' ? [] : (input.addons || []),
      addonIds: order.source === 'vendor' ? [] : (input.addonIds || []),
      total,
      totalText: formatRM(total)
    };
    saveOrders(orders);
    return { ok: true, order: orders[idx] };
  }

  // Student toggles a mock-stall pass between active and collected (the old flow).
  function toggleMockCollected(orderId, studentEmail) {
    const orders = listOrders();
    const idx = orders.findIndex((o) => o.id === orderId);
    if (idx === -1) return fail('Order not found.');
    const order = orders[idx];
    if (lower(order.studentEmail) !== lower(studentEmail)) return fail('Order not found.');
    if (order.source !== 'mock' || order.status === 'cancelled') return fail('This order is updated by the stall.');
    const status = order.status === 'collected' ? 'active' : 'collected';
    orders[idx] = { ...order, status, history: order.history.concat({ status, at: Date.now() }) };
    saveOrders(orders);
    return { ok: true, order: orders[idx] };
  }

  // actor: { type: 'vendor' | 'student', email }
  function transitionOrder(orderId, nextStatus, actor, reason) {
    const orders = listOrders();
    const idx = orders.findIndex((o) => o.id === orderId);
    if (idx === -1) return fail('Order not found.');
    const order = orders[idx];
    if (order.source !== 'vendor') return fail('This order is not handled by a vendor.');

    const type = actor && actor.type;
    if (type === 'vendor') {
      const stall = getStall(order.stallId);
      if (!stall || lower(stall.vendorEmail) !== lower(actor.email)) return fail('This order belongs to another stall.');
      if (stall.status !== 'approved') return fail('Your stall is not active.');
    } else if (type === 'student') {
      if (lower(order.studentEmail) !== lower(actor.email)) return fail('Order not found.');
    } else {
      return fail('Not allowed.');
    }

    const allowed = (TRANSITIONS[type][order.status] || []);
    if (!allowed.includes(nextStatus)) {
      if (type === 'student' && nextStatus === 'cancelled') {
        return fail('The stall already accepted this order, so it can no longer be cancelled.');
      }
      return fail('This order is already ' + order.status + '.');
    }

    let why = String(reason || '').trim();
    if (NEEDS_REASON.includes(nextStatus)) {
      if (type === 'student' && !why) why = 'Cancelled by student';
      if (!why) return fail('Please give a reason for the student.');
    } else {
      why = '';
    }

    orders[idx] = {
      ...order,
      status: nextStatus,
      reason: why.slice(0, 160),
      history: order.history.concat({ status: nextStatus, at: Date.now() })
    };
    saveOrders(orders);
    return { ok: true, order: orders[idx] };
  }

  // Hide the student's finished orders from My Orders (they stay for the stall and the stats).
  function hideFinishedForStudent(studentEmail) {
    const key = lower(studentEmail);
    let hidden = 0;
    const orders = listOrders().map((o) => {
      if (lower(o.studentEmail) !== key || o.hiddenForStudent || !FINISHED_STATUSES.includes(o.status)) return o;
      hidden += 1;
      return { ...o, hiddenForStudent: true };
    });
    if (hidden > 0) saveOrders(orders);
    return hidden;
  }

  function cancelOpenOrders(predicate, reason) {
    let cancelled = 0;
    const now = Date.now();
    const orders = listOrders().map((o) => {
      if (!isOpenStatus(o.status) || !predicate(o)) return o;
      cancelled += 1;
      return { ...o, status: 'cancelled', reason, history: o.history.concat({ status: 'cancelled', at: now }) };
    });
    if (cancelled > 0) saveOrders(orders);
    return cancelled;
  }

  /* ==================================================================== */
  /* Suspension (strict)                                                  */
  /* ==================================================================== */

  function suspendUser(email, actorEmail) {
    if (!Auth) return fail('Accounts are unavailable.');
    const user = findUser(email);
    if (!user) return fail('User not found.');
    if (lower(user.email) === lower(actorEmail)) return fail("You can't suspend your own account.");
    if (user.role === 'Admin') return fail("Admin accounts can't be suspended.");
    if (Auth.statusOf(user) === 'suspended') return fail('This account is already suspended.');

    Auth.setUserStatus(user.email, 'suspended');
    let cancelled = 0;
    if (user.role === 'Vendor') {
      const stall = getStallByVendor(user.email);
      if (stall) {
        if (stall.status === 'approved') {
          writeStall({ ...stall, status: 'suspended', isOpen: false, updatedAt: Date.now() });
        }
        cancelled = cancelOpenOrders((o) => o.stallId === stall.id, SUSPENDED_REASON);
      }
    } else {
      cancelled = cancelOpenOrders((o) => lower(o.studentEmail) === lower(user.email), SUSPENDED_REASON);
    }
    return { ok: true, cancelled };
  }

  function reactivateUser(email) {
    if (!Auth) return fail('Accounts are unavailable.');
    const user = findUser(email);
    if (!user) return fail('User not found.');
    if (Auth.statusOf(user) === 'active') return fail('This account is already active.');
    Auth.setUserStatus(user.email, 'active');
    if (user.role === 'Vendor') {
      const stall = getStallByVendor(user.email);
      if (stall && stall.status === 'suspended') {
        writeStall({ ...stall, status: 'approved', updatedAt: Date.now() });
      }
    }
    return { ok: true };
  }

  /* ==================================================================== */
  /* Dashboard stats                                                      */
  /* ==================================================================== */

  function startOfToday() {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d.getTime();
  }

  /* ==================================================================== */
  /* Feedback (complaints from students and vendors)                      */
  /* ==================================================================== */

  const FEEDBACK_CATEGORIES = {
    Student: ['Food quality', 'Pricing', 'Stall service', 'Hygiene', 'App problem', 'Other'],
    // Vendors can only report problems with the stall and its facilities.
    Vendor: ['Stall condition', 'Damaged infrastructure', 'Water & electricity', 'Cleanliness & pests', 'Safety hazard', 'Other facility issue']
  };

  // Newest first. Complaints sent in the same millisecond fall back to insertion
  // order (later index = newer), so the list never shuffles between renders.
  function listFeedback() {
    return loadList(KEY_FEEDBACK)
      .map((item, index) => ({ item, index }))
      .sort((a, b) => b.item.createdAt - a.item.createdAt || b.index - a.index)
      .map((entry) => entry.item);
  }

  // input: { fromEmail, category, message }
  function submitFeedback(input) {
    const user = findUser(input.fromEmail);
    if (!user) return fail('Please sign in to send feedback.');
    if (!isUserActive(user.email)) return fail('Your account is not active.');
    const allowed = FEEDBACK_CATEGORIES[user.role] || FEEDBACK_CATEGORIES.Student;
    const category = String(input.category || '').trim();
    if (!allowed.includes(category)) return fail('Please choose a category.');
    const message = String(input.message || '').trim();
    if (message.length < 3) return fail('Please describe the issue.');
    if (message.length > 500) return fail('Message must be 500 characters or fewer.');
    const item = {
      id: newId('fb'),
      fromEmail: user.email,
      fromName: user.name,
      role: user.role,
      category,
      message,
      status: 'open',
      createdAt: Date.now(),
      resolvedAt: null
    };
    const all = loadList(KEY_FEEDBACK);
    all.push(item);
    saveList(KEY_FEEDBACK, all);
    return { ok: true, item };
  }

  function setFeedbackStatus(id, status) {
    const all = loadList(KEY_FEEDBACK);
    const idx = all.findIndex((f) => f.id === id);
    if (idx === -1) return fail('Feedback not found.');
    const next = status === 'resolved' ? 'resolved' : 'open';
    all[idx] = { ...all[idx], status: next, resolvedAt: next === 'resolved' ? Date.now() : null };
    saveList(KEY_FEEDBACK, all);
    return { ok: true, item: all[idx] };
  }

  function feedbackStats() {
    const all = loadList(KEY_FEEDBACK);
    const byCategory = {};
    let open = 0;
    all.forEach((f) => {
      byCategory[f.category] = (byCategory[f.category] || 0) + 1;
      if (f.status !== 'resolved') open += 1;
    });
    return { total: all.length, open, resolved: all.length - open, byCategory };
  }

  function computeStats() {
    const users = Auth ? Auth.loadUsers() : [];
    const stalls = listStalls();
    const orders = listOrders();
    const today = startOfToday();

    const userStats = { total: users.length, Student: 0, Vendor: 0, Admin: 0, suspended: 0 };
    users.forEach((u) => {
      if (userStats[u.role] !== undefined) userStats[u.role] += 1;
      if (Auth && Auth.statusOf(u) === 'suspended') userStats.suspended += 1;
    });

    const stallStats = { total: stalls.length, pending: 0, approved: 0, rejected: 0, suspended: 0 };
    stalls.forEach((s) => {
      if (stallStats[s.status] !== undefined) stallStats[s.status] += 1;
    });

    const byStatus = { open: 0, collected: 0, rejected: 0, cancelled: 0 };
    let todayCount = 0;
    const perStall = new Map();
    const perItem = new Map();

    orders.forEach((o) => {
      if (o.createdAt >= today) todayCount += 1;
      if (isOpenStatus(o.status)) byStatus.open += 1;
      else if (byStatus[o.status] !== undefined) byStatus[o.status] += 1;

      const stallKey = stallKeyOf(o);
      if (!perStall.has(stallKey)) {
        perStall.set(stallKey, { name: o.stall || 'Unknown stall', source: o.source, orders: 0, today: 0, revenue: 0 });
      }
      const s = perStall.get(stallKey);
      s.orders += 1;
      if (o.createdAt >= today) s.today += 1;
      if (o.status === 'collected') s.revenue += o.total;

      if (o.status === 'rejected' || o.status === 'cancelled') return;
      const itemKey = lower(o.dish) + '|' + stallKey;
      if (!perItem.has(itemKey)) perItem.set(itemKey, { name: o.dish, stall: o.stall, qty: 0 });
      perItem.get(itemKey).qty += o.qty || 1;
    });

    return {
      users: userStats,
      stalls: stallStats,
      orders: { total: orders.length, today: todayCount, byStatus },
      feedback: feedbackStats(),
      perStall: Array.from(perStall.values()).sort((a, b) => b.orders - a.orders || a.name.localeCompare(b.name)),
      topItems: Array.from(perItem.values()).sort((a, b) => b.qty - a.qty || a.name.localeCompare(b.name)).slice(0, 5)
    };
  }

  /* ==================================================================== */
  /* Trends over time (line charts on the admin Statistics page)          */
  /* ==================================================================== */

  const DAY_MS = 86400000;

  // Users and stalls are cumulative (totals to date); orders are counted per day.
  function computeTrends(days) {
    const span = Math.max(2, Math.min(30, Number(days) || 7));
    const today = startOfToday();
    const buckets = [];
    for (let i = span - 1; i >= 0; i--) {
      const from = today - i * DAY_MS;
      const date = new Date(from);
      buckets.push({
        from,
        to: from + DAY_MS - 1,
        label: span > 10
          ? String(date.getDate())
          : date.toLocaleDateString(undefined, { weekday: 'short' }),
        fullLabel: date.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
      });
    }

    const users = Auth ? Auth.loadUsers() : [];
    const stalls = listStalls();
    const orders = listOrders();
    const feedback = loadList(KEY_FEEDBACK);

    const blank = () => buckets.map(() => 0);
    const userSeries = { Student: blank(), Vendor: blank(), Admin: blank(), total: blank() };
    const stallSeries = { pending: blank(), approved: blank(), rejected: blank(), suspended: blank() };
    const orderSeries = { open: blank(), collected: blank(), rejected: blank(), cancelled: blank(), total: blank() };
    const feedbackSeries = { received: blank(), resolved: blank() };

    buckets.forEach((b, i) => {
      // Accounts created before this app version have no createdAt; count them as existing.
      users.forEach((u) => {
        if ((u.createdAt || 0) > b.to) return;
        if (userSeries[u.role]) userSeries[u.role][i] += 1;
        userSeries.total[i] += 1;
      });
      stalls.forEach((s) => {
        const status = stallStatusAt(s, b.to);
        if (status && stallSeries[status]) stallSeries[status][i] += 1;
      });
    });

    const indexOfDay = (ts) => Math.floor((ts - buckets[0].from) / DAY_MS);

    orders.forEach((o) => {
      const i = indexOfDay(o.createdAt);
      if (i < 0 || i >= buckets.length) return;
      const key = isOpenStatus(o.status) ? 'open' : o.status;
      if (orderSeries[key]) orderSeries[key][i] += 1;
      orderSeries.total[i] += 1;
    });

    feedback.forEach((f) => {
      const i = indexOfDay(f.createdAt);
      if (i >= 0 && i < buckets.length) feedbackSeries.received[i] += 1;
      if (f.resolvedAt) {
        const r = indexOfDay(f.resolvedAt);
        if (r >= 0 && r < buckets.length) feedbackSeries.resolved[r] += 1;
      }
    });

    return {
      days: span,
      labels: buckets.map((b) => b.label),
      fullLabels: buckets.map((b) => b.fullLabel),
      users: userSeries,
      stalls: stallSeries,
      orders: orderSeries,
      feedback: feedbackSeries
    };
  }

  /* ==================================================================== */
  /* Calendar events (posted by admins, read by vendors)                  */
  /* ==================================================================== */

  const EVENT_TYPES = ['Holiday', 'Exam', 'Event', 'Break'];

  // Local date as YYYY-MM-DD. Events use plain dates, so there is no time zone maths.
  function dateKey(ts) {
    const d = new Date(ts);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function isValidDateKey(value) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || ''));
    if (!m) return false;
    const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    return d.getFullYear() === Number(m[1]) && d.getMonth() === Number(m[2]) - 1 && d.getDate() === Number(m[3]);
  }

  function addDaysKey(key, n) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
    return dateKey(new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + n).getTime());
  }

  // Oldest start first, then by end date and title.
  function listEvents() {
    return loadList(KEY_EVENTS)
      .filter((e) => e && isValidDateKey(e.startDate) && isValidDateKey(e.endDate))
      .sort((a, b) => a.startDate.localeCompare(b.startDate) || a.endDate.localeCompare(b.endDate) || a.title.localeCompare(b.title));
  }

  function getEvent(id) {
    return listEvents().find((e) => e.id === id) || null;
  }

  // Entries that touch the window [from, from + days]. A running multi-day entry counts.
  function listUpcoming(days, fromKey) {
    const from = isValidDateKey(fromKey) ? fromKey : dateKey(Date.now());
    const to = addDaysKey(from, Math.max(0, Math.round(Number(days) || 0)));
    return listEvents().filter((e) => e.endDate >= from && e.startDate <= to);
  }

  function cleanEventInput(input) {
    const i = input || {};
    const startDate = String(i.startDate || '').trim();
    return {
      title: String(i.title || '').trim().replace(/\s+/g, ' '),
      type: String(i.type || '').trim(),
      startDate,
      endDate: String(i.endDate || '').trim() || startDate,
      note: String(i.note || '').trim()
    };
  }

  function validateEventInput(data) {
    if (!data.title) return 'Please enter a title.';
    if (data.title.length > 60) return 'Title must be 60 characters or fewer.';
    if (!EVENT_TYPES.includes(data.type)) return 'Please choose a type.';
    if (!isValidDateKey(data.startDate)) return 'Please choose a valid start date.';
    if (!isValidDateKey(data.endDate)) return 'Please choose a valid end date.';
    if (data.endDate < data.startDate) return 'The end date cannot be before the start date.';
    if (data.note.length > 200) return 'Note must be 200 characters or fewer.';
    return null;
  }

  function checkAdmin(email) {
    const user = findUser(email);
    if (!user || user.role !== 'Admin' || !isUserActive(user.email)) return fail('Only admins can post calendar entries.');
    return { ok: true, user };
  }

  function addEvent(actorEmail, input) {
    const who = checkAdmin(actorEmail);
    if (!who.ok) return who;
    const data = cleanEventInput(input);
    const error = validateEventInput(data);
    if (error) return fail(error);
    const event = { id: newId('ev'), ...data, createdBy: who.user.email, createdAt: Date.now() };
    const all = loadList(KEY_EVENTS);
    all.push(event);
    saveList(KEY_EVENTS, all);
    return { ok: true, event };
  }

  function updateEvent(id, actorEmail, input) {
    const who = checkAdmin(actorEmail);
    if (!who.ok) return who;
    const all = loadList(KEY_EVENTS);
    const idx = all.findIndex((e) => e.id === id);
    if (idx === -1) return fail('Entry not found.');
    const data = cleanEventInput(input);
    const error = validateEventInput(data);
    if (error) return fail(error);
    all[idx] = { ...all[idx], ...data, updatedAt: Date.now() };
    saveList(KEY_EVENTS, all);
    return { ok: true, event: all[idx] };
  }

  function removeEvent(id, actorEmail) {
    const who = checkAdmin(actorEmail);
    if (!who.ok) return who;
    const all = loadList(KEY_EVENTS);
    const event = all.find((e) => e.id === id);
    if (!event) return fail('Entry not found.');
    saveList(KEY_EVENTS, all.filter((e) => e.id !== id));
    return { ok: true, event };
  }

  /* ==================================================================== */
  /* Vendor dashboard numbers                                             */
  /* ==================================================================== */

  // Orders per status today, revenue (collected orders only) for today / 7 / 30 days,
  // plus the top items and a per-day order count over the last `days` days.
  function vendorStats(stallId, days) {
    const span = Math.max(2, Math.min(30, Number(days) || 7));
    const today = startOfToday();
    const orders = ordersForStall(stallId);

    const byStatus = { pending: 0, accepted: 0, preparing: 0, ready: 0, collected: 0, rejected: 0, cancelled: 0 };
    const revenue = { today: 0, week: 0, month: 0 };
    const perItem = new Map();
    const labels = [];
    const fullLabels = [];
    const daily = [];
    for (let i = span - 1; i >= 0; i--) {
      const d = new Date(today - i * DAY_MS);
      labels.push(span > 10 ? String(d.getDate()) : d.toLocaleDateString(undefined, { weekday: 'short' }));
      fullLabels.push(d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' }));
      daily.push(0);
    }
    const firstDay = today - (span - 1) * DAY_MS;

    orders.forEach((o) => {
      if (o.createdAt >= today && byStatus[o.status] !== undefined) byStatus[o.status] += 1;
      if (o.createdAt >= firstDay) {
        const idx = Math.floor((o.createdAt - firstDay) / DAY_MS);
        if (idx >= 0 && idx < span) daily[idx] += 1;
      }
      if (o.status === 'collected') {
        if (o.createdAt >= today) revenue.today += o.total;
        if (o.createdAt >= today - 6 * DAY_MS) revenue.week += o.total;
        if (o.createdAt >= today - 29 * DAY_MS) revenue.month += o.total;
      }
      if (o.createdAt >= firstDay && o.status !== 'rejected' && o.status !== 'cancelled') {
        const key = lower(o.dish);
        if (!perItem.has(key)) perItem.set(key, { name: o.dish, qty: 0 });
        perItem.get(key).qty += o.qty || 1;
      }
    });

    const round = (n) => Math.round(n * 100) / 100;
    return {
      days: span,
      todayTotal: Object.keys(byStatus).reduce((sum, k) => sum + byStatus[k], 0),
      byStatus,
      revenue: { today: round(revenue.today), week: round(revenue.week), month: round(revenue.month) },
      topItems: Array.from(perItem.values()).sort((a, b) => b.qty - a.qty || a.name.localeCompare(b.name)).slice(0, 5),
      labels,
      fullLabels,
      daily
    };
  }

  /* ==================================================================== */
  /* Demo seed: one approved vendor stall with a small menu               */
  /* ==================================================================== */

  // A few sample calendar entries, dated from today so the demo always has something upcoming.
  function seedDemoEvents() {
    try {
      if (localStorage.getItem(KEY_EVENTS_SEEDED) === '1') return;
      localStorage.setItem(KEY_EVENTS_SEEDED, '1');
    } catch {
      return;
    }
    if (loadList(KEY_EVENTS).length) return;
    const t = dateKey(Date.now());
    const admin = Auth && Auth.DEMO_ADMIN ? Auth.DEMO_ADMIN.email : 'admin@makanpintar.my';
    const make = (title, type, from, to, note) => ({
      id: newId('ev'), title, type, startDate: addDaysKey(t, from), endDate: addDaysKey(t, to),
      note, createdBy: admin, createdAt: Date.now()
    });
    saveList(KEY_EVENTS, [
      make('Public holiday', 'Holiday', 3, 3, 'No classes. Expect very few students on campus.'),
      make('Mid semester exams', 'Exam', 7, 11, 'Students stay for revision. Lunch and late snacks stay busy.'),
      make('Campus Food Fair', 'Event', 5, 5, 'Outside food stalls open at the main field.'),
      make('Semester break', 'Break', 14, 27, 'Most students go home. Cook small batches.')
    ]);
  }

  function seedDemoData() {
    try {
      if (localStorage.getItem(KEY_SEEDED) === '1') return;
    } catch {
      return;
    }
    const vendorEmail = Auth ? Auth.DEMO_VENDOR.email : 'vendor@makanpintar.my';
    if (!getStallByVendor(vendorEmail)) {
      const now = Date.now();
      const stall = writeStall({
        id: 'stall-demo-siti',
        vendorEmail,
        name: 'Warung Siti',
        location: DATA.locations[1] || 'Kolej Dahlia Cafe',
        stallNo: '06',
        description: 'Next to the drinks counter, opposite the student lounge.',
        isOpen: true,
        status: 'approved',
        rejectReason: '',
        createdAt: now,
        updatedAt: now
      });
      const img = (i) => (DATA.meals[i] && DATA.meals[i].image) || '';
      const items = listAllMenuItems().concat([
        { id: 'mi-demo-mee', stallId: stall.id, name: 'Mee Goreng Mamak', description: '1 plate (Mee + Egg + Sayur)', price: 4.5, prepTime: 'Fresh 4-6m', image: img(1), createdAt: now },
        { id: 'mi-demo-nasigoreng', stallId: stall.id, name: 'Nasi Goreng Kampung', description: '1 plate (Fried Rice + Ikan Bilis)', price: 5.0, prepTime: 'Fresh 3-5m', image: img(0), createdAt: now },
        { id: 'mi-demo-tehtarik', stallId: stall.id, name: 'Teh Tarik', description: '1 cup (Hot)', price: 1.8, prepTime: 'Ready now', image: '', createdAt: now }
      ]);
      saveList(KEY_MENU, items);
    }
    try { localStorage.setItem(KEY_SEEDED, '1'); } catch { /* ignore */ }
  }

  seedDemoData();
  seedDemoEvents();
  if (window.MakanDemoData) window.MakanDemoData.seed({ placeholder: PLACEHOLDER_IMAGE });

  window.MakanStore = {
    KEYS: [KEY_STALLS, KEY_MENU, KEY_ORDERS, KEY_FEEDBACK, KEY_ADMIN_ACTIONS, KEY_EVENTS, 'mp_users'],
    EVENT_TYPES,
    dateKey,
    addDaysKey,
    isValidDateKey,
    listEvents,
    getEvent,
    listUpcoming,
    addEvent,
    updateEvent,
    removeEvent,
    vendorStats,
    PLACEHOLDER_IMAGE,
    SUSPENDED_REASON,
    formatRM,
    // stalls
    listStalls,
    getStall,
    getStallByVendor,
    isStallPublic,
    listPublicStalls,
    listPublicStallsWithItems,
    stallLocationText,
    statsForStall,
    recordAdminAction,
    getLastAdminAction,
    registerStall,
    updateStallDetails,
    setStallOpen,
    approveStall,
    rejectStall,
    // menu
    listMenuItems,
    getMenuItem,
    addMenuItem,
    updateMenuItem,
    deleteMenuItem,
    listPublicMeals,
    getVendorMeal,
    // orders
    isOpenStatus,
    listOrders,
    getOrder,
    ordersForStudent,
    ordersForStall,
    migrateLegacyOrders,
    createOrder,
    updateOrderItems,
    toggleMockCollected,
    transitionOrder,
    hideFinishedForStudent,
    // users
    suspendUser,
    reactivateUser,
    // stats
    computeStats,
    computeTrends,
    stallStatusAt,
    // feedback
    FEEDBACK_CATEGORIES,
    listFeedback,
    submitFeedback,
    setFeedbackStatus,
    feedbackStats
  };
})();
