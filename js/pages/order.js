/* ==========================================================================
   MakanPintar: Order Card Detail Module (order.html)
   Includes Material 3 Expressive Contained Morphing Loader
   ========================================================================== */

(function () {
  'use strict';

  const App = window.MakanApp;
  if (!App || !document.getElementById('view-order')) return;

  const {
    DATA,
    state,
    saveJson,
    saveOrderDraft,
    formatRM,
    escapeHtml,
    getMealById,
    showToast,
    refreshView,
    navigate,
    renderActivePassUI,
    openOrderModal,
    startExpressiveLoader
  } = App;

  const Store = window.MakanStore || null;

  // Items from approved vendor stalls: no add-ons, and the stall must be open.
  function isVendorMeal(meal) {
    return Boolean(meal) && meal.source === 'vendor';
  }

  function savedOrder() {
    return state.editingOrderId ? state.orders.find((o) => o.id === state.editingOrderId) || null : null;
  }

  // Once a vendor accepts an order (or it is finished), its quantity is fixed.
  function isLockedOrder(order) {
    if (!order) return false;
    return order.source === 'vendor' ? order.status !== 'pending' : order.status !== 'active';
  }

  function calculateTotal() {
    const meal = getMealById(state.selectedMealId);
    if (isVendorMeal(meal)) return meal.price * state.qty;
    let addonsPerUnit = 0;
    DATA.addons.forEach((a) => {
      if (state.selectedAddons.has(a.id)) addonsPerUnit += a.price;
    });
    return (meal.price + addonsPerUnit) * state.qty;
  }

  function updateOrderTotals() {
    const qtyEl = document.getElementById('qty-display');
    if (!qtyEl) return;
    const order = savedOrder();
    const meal = getMealById(state.selectedMealId);
    const locked = isLockedOrder(order);
    if (locked) state.qty = order.qty || state.qty;
    const total = order && locked ? order.total || calculateTotal() : calculateTotal();

    qtyEl.textContent = String(state.qty);
    document.getElementById('btn-qty-minus').disabled = state.qty <= 1 || locked;
    document.getElementById('btn-qty-plus').disabled = locked;
    document.getElementById('price-display').textContent = formatRM(total);

    const textEl = document.getElementById('btn-order-text');
    const iconEl = document.getElementById('btn-order-icon');
    const submitBtn = document.getElementById('btn-submit-order');

    if (submitBtn) submitBtn.disabled = false;

    if (order) {
      textEl.textContent = 'Show Pass';
      iconEl.textContent = 'qr_code_2';
      return;
    }

    if (isVendorMeal(meal) && (!meal.isAvailable || !meal.isOpen)) {
      textEl.textContent = meal.isAvailable ? 'Stall closed' : 'Not available';
      iconEl.textContent = 'door_front';
      if (submitBtn) submitBtn.disabled = true;
      return;
    }

    textEl.textContent = 'Make Order';
    iconEl.textContent = 'shopping_bag';
  }

  function renderOrderCard() {
    const imgEl = document.getElementById('order-img');
    if (!imgEl) return;
    window.MakanSkeleton?.show('view-order');
    const meal = getMealById(state.selectedMealId);
    imgEl.src = meal.image || (Store ? Store.PLACEHOLDER_IMAGE : '');
    imgEl.alt = meal.fullName;
    document.getElementById('order-prep-time').textContent = meal.prepTime;
    document.getElementById('order-stall').textContent = meal.stall.toUpperCase();
    document.getElementById('order-dish').textContent = meal.fullName;
    document.getElementById('order-serving').textContent = meal.servingText;
    document.getElementById('order-location').textContent = meal.location;
    document.getElementById('order-walk').textContent = meal.walkTime;
    const landmarkEl = document.getElementById('order-landmark');
    if (landmarkEl) landmarkEl.textContent = meal.fromLandmark;
    document.getElementById('order-directions').textContent = meal.directions;

    const vendorMeal = isVendorMeal(meal);
    const favText = document.getElementById('order-fav-text');
    if (favText) favText.textContent = vendorMeal ? 'Campus Vendor' : 'Student Budget Favorite';
    const routeStatus = document.querySelector('#route-toggle .route-status');
    if (routeStatus) {
      const open = !vendorMeal || (meal.isAvailable && meal.isOpen);
      if (!vendorMeal) {
        routeStatus.innerHTML = '<span class="ready-dot"></span> Stall Open · Cooked fresh in 3-5 mins';
      } else if (open) {
        routeStatus.innerHTML = `<span class="ready-dot"></span> Stall Open · ${escapeHtml(meal.prepTime)}`;
      } else {
        routeStatus.innerHTML = '<span class="ready-dot" style="background:var(--outline);"></span> Stall Closed · Ordering paused';
      }
    }

    const chipsEl = document.getElementById('addon-chips');
    const addonsSection = chipsEl ? chipsEl.closest('.addons-section') : null;
    if (addonsSection) addonsSection.style.display = vendorMeal ? 'none' : '';
    if (chipsEl) {
      chipsEl.innerHTML = vendorMeal ? '' : DATA.addons
        .map((addon) => {
          const active = state.selectedAddons.has(addon.id) ? ' active' : '';
          return `<button type="button" class="addon-chip${active}" data-addon="${addon.id}">${escapeHtml(addon.label)}</button>`;
        })
        .join('');
    }

    updateOrderTotals();
    window.MakanSkeleton?.reveal('view-order', imgEl, 240);
  }

  document.addEventListener('click', (e) => {
    const addonBtn = e.target.closest('[data-addon]');
    if (addonBtn && !isLockedOrder(savedOrder())) {
      const id = addonBtn.dataset.addon;
      if (state.selectedAddons.has(id)) state.selectedAddons.delete(id);
      else state.selectedAddons.add(id);
      addonBtn.classList.toggle('active');
      saveOrderDraft();
      updateOrderTotals();
    }
  });

  document.getElementById('btn-order-back')?.addEventListener('click', () => {
    navigate(state.previousView || 'explore');
  });
  document.getElementById('btn-order-eco')?.addEventListener('click', () => {
    showToast('Verified subsidized student price · Updated today');
  });

  document.getElementById('btn-qty-plus')?.addEventListener('click', () => {
    if (state.qty < 10) {
      state.qty += 1;
      saveOrderDraft();
      updateOrderTotals();
    }
  });
  document.getElementById('btn-qty-minus')?.addEventListener('click', () => {
    if (state.qty > 1) {
      state.qty -= 1;
      saveOrderDraft();
      updateOrderTotals();
    }
  });

  const routeToggle = document.getElementById('route-toggle');
  routeToggle?.addEventListener('click', () => {
    const isOpen = routeToggle.classList.toggle('open');
    routeToggle.setAttribute('aria-expanded', String(isOpen));
  });

  let submittingOrder = false;
  const submitOrderBtn = document.getElementById('btn-submit-order');
  submitOrderBtn?.addEventListener('click', () => {
    if (!state.user) return;

    const existingOrder = savedOrder();
    if (existingOrder) {
      let shown = existingOrder;
      if (Store && !isLockedOrder(existingOrder)) {
        const res = Store.updateOrderItems(existingOrder.id, state.user.email, {
          qty: state.qty,
          addonIds: Array.from(state.selectedAddons),
          addons: DATA.addons.filter((a) => state.selectedAddons.has(a.id)).map((a) => a.label),
          total: calculateTotal()
        });
        if (res.ok) shown = res.order;
      }
      App.reloadOrders();
      saveOrderDraft();
      refreshView('orders');
      openOrderModal(shown);
      return;
    }

    const mealNow = getMealById(state.selectedMealId);
    if (isVendorMeal(mealNow) && (!mealNow.isAvailable || !mealNow.isOpen)) {
      showToast(mealNow.isAvailable ? 'This stall is closed right now' : 'This stall is not available');
      updateOrderTotals();
      return;
    }

    if (submittingOrder) return;
    submittingOrder = true;
    const iconEl = document.getElementById('btn-order-icon');
    submitOrderBtn.classList.add('is-loading');
    submitOrderBtn.setAttribute('aria-label', 'Creating order pass');
    const stopLoader = iconEl ? startExpressiveLoader(iconEl) : () => {};

    setTimeout(() => {
      stopLoader();
      submittingOrder = false;
      submitOrderBtn.classList.remove('is-loading');
      submitOrderBtn.removeAttribute('aria-label');
      if (iconEl) iconEl.textContent = 'shopping_bag';
      const meal = getMealById(state.selectedMealId);
      const vendorMeal = isVendorMeal(meal);
      const addonIds = vendorMeal ? [] : Array.from(state.selectedAddons);
      const res = Store
        ? Store.createOrder({
            studentEmail: state.user.email,
            meal,
            qty: state.qty,
            addonIds,
            addons: DATA.addons.filter((a) => addonIds.includes(a.id)).map((a) => a.label),
            total: calculateTotal()
          })
        : { ok: false, error: 'Orders are unavailable.' };
      if (!res.ok) {
        showToast(res.error);
        updateOrderTotals();
        return;
      }
      const pass = res.order;
      state.editingOrderId = pass.id;
      App.reloadOrders();
      saveOrderDraft();
      updateOrderTotals();
      refreshView('orders');
      openOrderModal(pass);
    }, 1150);
  });

  renderOrderCard();
  App.register('order', renderOrderCard);
  // Another tab changed a stall or order: update the button without the skeleton.
  App.register('order:live', updateOrderTotals);
})();
