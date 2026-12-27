/* ==========================================================================
   MakanPintar: Campus Stalls Directory (view-stalls)
   Lists every stall with its location, nearest walk and meals.
   Open to everyone; tapping a meal opens the meal detail (read-only for non-students).
   ========================================================================== */
(function () {
  'use strict';

  const App = window.MakanApp;
  const Stalls = window.MakanStalls;
  if (!App || !Stalls || !document.getElementById('view-stalls')) return;

  const { DATA, formatRM, escapeHtml, findSwapOfferMeal, openMealOrder } = App;

  function renderStalls() {
    const listEl = document.getElementById('stalls-list');
    if (!listEl) return;

    const Store = window.MakanStore;
    const stalls = Stalls.buildStallIndex(DATA, Store ? Store.listPublicStallsWithItems() : []);
    if (stalls.length === 0) {
      listEl.innerHTML = `
        <div class="empty-state">
          <span class="material-symbols-outlined">storefront</span>
          <div style="font-weight:700;color:var(--text);">No stalls yet</div>
        </div>`;
      return;
    }

    listEl.innerHTML = stalls
      .map((stall) => {
        const items = stall.items
          .map(
            (item) => `
            <button type="button" class="stall-item" data-stall-item="${escapeHtml(item.id)}" data-offer="${item.isOffer ? '1' : '0'}">
              <span class="stall-item-name">${escapeHtml(item.name)}</span>
              <span class="stall-item-price">${formatRM(item.price)}</span>
              <span class="material-symbols-outlined stall-item-chevron" aria-hidden="true">chevron_right</span>
            </button>`
          )
          .join('');

        const walk = stall.nearestWalkTime
          ? `<span class="stall-walk">
               <span class="material-symbols-outlined" aria-hidden="true">directions_walk</span>
               ${escapeHtml(stall.nearestWalkTime)}
             </span>`
          : '';

        const vendorTags = stall.source === 'vendor'
          ? `<span class="stall-tags">
               <span class="status-pill st-approved">Campus Vendor</span>
               <span class="status-pill ${stall.isOpen ? 'st-open' : 'st-closed'}">${stall.isOpen ? 'Open now' : 'Closed'}</span>
             </span>`
          : '';
        const itemsHtml = items || '<p class="stall-locations" style="padding:4px 2px;">Menu coming soon.</p>';

        return `
          <article class="stall-card">
            <div class="stall-head">
              <div class="stall-icon"><span class="material-symbols-outlined" aria-hidden="true">storefront</span></div>
              <div class="stall-head-text">
                <h2 class="stall-name">${escapeHtml(stall.name)}</h2>
                <p class="stall-locations">${escapeHtml(stall.locations.join(' · '))}</p>
                ${walk}
                ${vendorTags}
              </div>
            </div>
            <div class="stall-items">${itemsHtml}</div>
          </article>`;
      })
      .join('');
  }

  document.getElementById('stalls-list')?.addEventListener('click', (e) => {
    const itemBtn = e.target.closest('[data-stall-item]');
    if (!itemBtn) return;
    const id = itemBtn.dataset.stallItem;
    if (itemBtn.dataset.offer === '1') {
      const offerMeal = findSwapOfferMeal(id);
      if (offerMeal) openMealOrder(offerMeal.id, offerMeal);
    } else {
      openMealOrder(id);
    }
  });

  renderStalls();
  App.register('stalls', renderStalls);
})();
