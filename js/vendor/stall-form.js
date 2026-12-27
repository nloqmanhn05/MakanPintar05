/* ==========================================================================
   MakanPintar: Vendor stall form, shared by the Stall tab and the Profile sheet.
   Builds the fields, reads them, and saves through MakanStore.
   Exposes window.VendorStallForm. Load after context.js, before stall.js and main.js.
   ========================================================================== */
(function () {
  'use strict';

  const Shell = window.MakanShell;
  const Store = window.MakanStore;
  const DATA = window.MAKAN_DATA || { locations: [] };
  if (!Shell || !Store) return;

  const { escapeHtml } = Shell;

  const CUISINE_HINTS = ['Malay', 'Western', 'Chinese', 'Indian', 'Drinks', 'Snacks'];

  // idPrefix keeps ids unique when the form is on the page twice (tab + sheet).
  function fieldsHtml(stall, idPrefix) {
    const v = Object.assign(
      { name: '', location: '', stallNo: '', description: '', cuisine: '', openingHours: '', phone: '' },
      stall || {}
    );
    const p = idPrefix;
    const options = ['<option value="" disabled' + (v.location ? '' : ' selected') + '>Choose a cafeteria</option>']
      .concat(DATA.locations.map((loc) =>
        `<option value="${escapeHtml(loc)}"${loc === v.location ? ' selected' : ''}>${escapeHtml(loc)}</option>`))
      .join('');
    return `
      <div class="auth-error" role="alert" aria-live="polite"></div>
      <div class="field">
        <label for="${p}-name">Stall name</label>
        <div class="input-pill">
          <span class="material-symbols-outlined lead-icon">storefront</span>
          <input type="text" id="${p}-name" data-f="name" maxlength="60" placeholder="e.g. Nasi Lemak Kak Ani" value="${escapeHtml(v.name)}" required>
        </div>
      </div>
      <div class="field">
        <label for="${p}-location">Campus cafeteria</label>
        <div class="input-pill">
          <span class="material-symbols-outlined lead-icon">location_on</span>
          <select id="${p}-location" data-f="location" required>${options}</select>
          <span class="material-symbols-outlined" style="color:var(--outline);pointer-events:none;">expand_more</span>
        </div>
      </div>
      <div class="field">
        <label for="${p}-no">Stall number</label>
        <div class="input-pill">
          <span class="material-symbols-outlined lead-icon">tag</span>
          <input type="text" id="${p}-no" data-f="stallNo" maxlength="10" placeholder="e.g. 04" value="${escapeHtml(v.stallNo)}" required>
        </div>
      </div>
      <div class="field">
        <label for="${p}-cuisine">Cuisine (optional)</label>
        <div class="input-pill">
          <span class="material-symbols-outlined lead-icon">ramen_dining</span>
          <input type="text" id="${p}-cuisine" data-f="cuisine" maxlength="30" list="${p}-cuisine-list" placeholder="e.g. Malay" value="${escapeHtml(v.cuisine)}">
          <datalist id="${p}-cuisine-list">${CUISINE_HINTS.map((c) => `<option value="${escapeHtml(c)}"></option>`).join('')}</datalist>
        </div>
      </div>
      <div class="field">
        <label for="${p}-hours">Opening hours (optional)</label>
        <div class="input-pill">
          <span class="material-symbols-outlined lead-icon">schedule</span>
          <input type="text" id="${p}-hours" data-f="openingHours" maxlength="40" placeholder="e.g. 8am - 4pm" value="${escapeHtml(v.openingHours)}">
        </div>
      </div>
      <div class="field">
        <label for="${p}-phone">Contact phone (optional)</label>
        <div class="input-pill">
          <span class="material-symbols-outlined lead-icon">call</span>
          <input type="tel" id="${p}-phone" data-f="phone" maxlength="20" placeholder="e.g. 012-345 6789" value="${escapeHtml(v.phone)}">
        </div>
      </div>
      <div class="field">
        <label for="${p}-desc">How to find you (optional)</label>
        <textarea class="console-textarea" id="${p}-desc" data-f="description" maxlength="200" rows="3"
          placeholder="e.g. Next to the drinks counter">${escapeHtml(v.description)}</textarea>
      </div>`;
  }

  function read(form) {
    const input = {};
    form.querySelectorAll('[data-f]').forEach((el) => { input[el.dataset.f] = el.value; });
    return input;
  }

  function showError(form, message) {
    const err = form.querySelector('.auth-error');
    if (!err) return;
    err.textContent = message;
    err.classList.add('visible');
    err.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  function clearError(form) {
    form.querySelector('.auth-error')?.classList.remove('visible');
  }

  // Saves the form. Returns { ok, error?, message? }, where message is the toast text.
  function save(form, user, stall) {
    const input = read(form);
    const res = stall
      ? Store.updateStallDetails(stall.id, user.email, input)
      : Store.registerStall(user.email, input);
    if (!res.ok) return res;
    let message = 'Stall details saved';
    if (!stall) message = 'Stall submitted. Waiting for admin approval.';
    else if (res.resubmitted) message = 'Resubmitted for approval';
    return { ok: true, message, stall: res.stall };
  }

  window.VendorStallForm = { fieldsHtml, read, save, showError, clearError };
})();
