/* ==========================================================================
   MakanPintar: Stall Index (data helper, no DOM)
   Groups meals and Smart Swap offers by stall for the Campus Stalls page,
   plus approved vendor stalls when they are passed in.
   Exposes window.MakanStalls. Load after data.js.
   ========================================================================== */
(function () {
  'use strict';

  // "Shop A · Kak Som" and "Kak Som" are the same stall.
  function normalizeStallName(name) {
    return String(name || '')
      .replace(/^\s*Shop\s+[A-Za-z0-9]+\s*·\s*/i, '')
      .trim();
  }

  function slugify(name) {
    return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  }

  // Prefer an explicit distance; otherwise parse "(150m)" from the walk time.
  function distanceOf(item) {
    if (typeof item.distanceM === 'number') return item.distanceM;
    const match = /\((\d+)\s*m\)/i.exec(String(item.walkTime || ''));
    return match ? Number(match[1]) : Infinity;
  }

  // vendorStalls (optional): MakanStore.listPublicStallsWithItems()
  function buildStallIndex(DATA, vendorStalls) {
    const byId = new Map();

    function add(rawStall, source, item) {
      const name = normalizeStallName(rawStall);
      if (!name) return;
      const id = slugify(name);
      if (!byId.has(id)) {
        byId.set(id, {
          id,
          name,
          locations: [],
          nearestDistanceM: Infinity,
          nearestWalkTime: '',
          items: []
        });
      }
      const stall = byId.get(id);
      if (source.location && !stall.locations.includes(source.location)) {
        stall.locations.push(source.location);
      }
      const dist = distanceOf(source);
      if (dist < stall.nearestDistanceM) {
        stall.nearestDistanceM = dist;
        stall.nearestWalkTime = source.walkTime || '';
      }
      if (!stall.items.some((i) => i.id === item.id)) stall.items.push(item);
    }

    (DATA.meals || []).forEach((meal) => {
      add(meal.stall, meal, { id: meal.id, name: meal.name, price: meal.price, isOffer: false });
    });

    (DATA.swapCatalog || []).forEach((group) => {
      (group.offers || []).forEach((offer) => {
        add(offer.stall, offer, {
          id: offer.id,
          name: group.itemName,
          price: offer.price,
          isOffer: true
        });
      });
    });

    const listed = Array.from(byId.values()).map((s) => ({ ...s, source: 'mock', isOpen: true }));

    // Approved vendor stalls (from MakanStore) keep their own id, so they never merge
    // with a listed stall that happens to share a name.
    const vendor = (vendorStalls || []).map((s) => ({
      id: 'vendor-' + s.id,
      stallId: s.id,
      name: s.name,
      locations: [s.locationText || s.location],
      nearestDistanceM: Infinity,
      nearestWalkTime: '',
      source: 'vendor',
      isOpen: Boolean(s.isOpen),
      items: (s.items || []).map((m) => ({ id: m.id, name: m.name, price: m.price, isOffer: false, isVendor: true }))
    }));

    return listed.concat(vendor)
      .map((s) => ({ ...s, items: s.items.slice().sort((a, b) => a.price - b.price) }))
      .sort((a, b) => a.nearestDistanceM - b.nearestDistanceM || a.name.localeCompare(b.name));
  }

  window.MakanStalls = { normalizeStallName, buildStallIndex };
})();
