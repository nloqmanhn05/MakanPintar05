/* ==========================================================================
   MakanPintar: My Profile Module (profile.html)
   ========================================================================== */

(function () {
  'use strict';

  const App = window.MakanApp;
  if (!App || !document.getElementById('view-profile')) return;

  const { DATA, state, saveJson, escapeHtml, showToast, navigate, closeSheetModal } = App;

  const DIETARY_OPTIONS = ['Halal', 'Balanced', 'Vegetarian', 'High Protein', 'No Restrictions'];

  function getInitials(name) {
    const parts = String(name || 'AH').trim().split(/\s+/);
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return String(name || 'AH').slice(0, 2).toUpperCase();
  }

  function renderProfile() {
    // The sign-in gate only lets signed-in students reach this view.
    if (!state.user) return;

    const initialsEl = document.getElementById('profile-initials');
    const nameEl = document.getElementById('profile-name');
    const emailEl = document.getElementById('profile-email');
    const roleEl = document.getElementById('profile-role');
    const locEl = document.getElementById('profile-location-val');
    const dietEl = document.getElementById('profile-diet-val');
    const logoutLabelEl = document.getElementById('profile-logout-label');
    const notifBtn = document.getElementById('notif-toggle');

    const user = state.user;

    if (initialsEl) initialsEl.textContent = getInitials(user.name);
    if (nameEl) nameEl.textContent = user.name;
    if (emailEl) emailEl.textContent = user.email;
    if (roleEl) roleEl.textContent = user.role || 'Student';
    if (locEl) locEl.textContent = state.location;

    const diet = localStorage.getItem('mp_diet') || 'Halal';
    if (dietEl) dietEl.textContent = diet;

    if (logoutLabelEl) {
      logoutLabelEl.textContent = 'Log Out';
    }

    if (notifBtn) {
      const enabled = localStorage.getItem('mp_notif') !== 'false';
      notifBtn.setAttribute('aria-checked', String(enabled));
    }
  }

  function openDietSheet() {
    const modal = document.getElementById('sheet-modal');
    if (!modal) return;
    const current = localStorage.getItem('mp_diet') || 'Halal';
    document.getElementById('sheet-title').textContent = 'Dietary Preferences';
    document.getElementById('sheet-subtitle').textContent = 'Used to highlight suitable campus meals';
    const list = document.getElementById('sheet-list');
    list.innerHTML = DIETARY_OPTIONS
      .map((opt) => {
        const sel = opt === current;
        return `
          <button type="button" class="sheet-option${sel ? ' selected' : ''}" data-pick-diet="${escapeHtml(opt)}">
            <span>${escapeHtml(opt)}</span>
            <span class="material-symbols-outlined" style="font-size:18px;color:var(--brand);">${sel ? 'check_circle' : 'restaurant_menu'}</span>
          </button>`;
      })
      .join('');
    modal.classList.add('open');
  }

  function openProfileLocationSheet() {
    const modal = document.getElementById('sheet-modal');
    if (!modal) return;
    document.getElementById('sheet-title').textContent = 'Campus Location';
    document.getElementById('sheet-subtitle').textContent = 'Choose your default campus cafeteria';
    const list = document.getElementById('sheet-list');
    list.innerHTML = DATA.locations
      .map((loc) => {
        const sel = loc === state.location;
        return `
          <button type="button" class="sheet-option${sel ? ' selected' : ''}" data-pick-profile-loc="${escapeHtml(loc)}">
            <span>${escapeHtml(loc)}</span>
            <span class="material-symbols-outlined" style="font-size:18px;color:var(--brand);">${sel ? 'check_circle' : 'location_on'}</span>
          </button>`;
      })
      .join('');
    modal.classList.add('open');
  }

  document.addEventListener('click', (e) => {
    const dietOpt = e.target.closest('[data-pick-diet]');
    if (dietOpt) {
      localStorage.setItem('mp_diet', dietOpt.dataset.pickDiet);
      closeSheetModal();
      renderProfile();
      showToast('Dietary preference: ' + dietOpt.dataset.pickDiet);
      return;
    }

    const locOpt = e.target.closest('[data-pick-profile-loc]');
    if (locOpt) {
      state.location = locOpt.dataset.pickProfileLoc;
      localStorage.setItem('mp_location', state.location);
      const locLabel = document.getElementById('current-location-label');
      if (locLabel) locLabel.textContent = state.location;
      closeSheetModal();
      renderProfile();
      showToast('Campus location: ' + state.location);
    }
  });

  document.getElementById('btn-profile-diet')?.addEventListener('click', openDietSheet);
  document.getElementById('btn-profile-saved')?.addEventListener('click', () => {
    navigate('orders');
  });
  document.getElementById('btn-profile-location')?.addEventListener('click', openProfileLocationSheet);

  const notifToggle = document.getElementById('notif-toggle');
  notifToggle?.addEventListener('click', () => {
    const isChecked = notifToggle.getAttribute('aria-checked') === 'true';
    const next = !isChecked;
    notifToggle.setAttribute('aria-checked', String(next));
    localStorage.setItem('mp_notif', String(next));
    showToast(next ? 'Notifications enabled' : 'Notifications muted');
  });

  function openFeedbackSheet() {
    const Store = window.MakanStore;
    if (!Store || !state.user) { navigate('signin'); return; }
    const cats = Store.FEEDBACK_CATEGORIES[state.user.role] || Store.FEEDBACK_CATEGORIES.Student;
    const modal = document.getElementById('sheet-modal');
    if (!modal) return;
    document.getElementById('sheet-title').textContent = 'Help & Feedback';
    document.getElementById('sheet-subtitle').textContent = 'Tell the campus admin about a problem';
    document.getElementById('sheet-list').innerHTML = `
      <form class="console-form" id="student-feedback-form" novalidate>
        <div class="auth-error" id="student-feedback-error" role="alert" aria-live="polite"></div>
        <div class="field">
          <label for="student-feedback-trigger" id="student-feedback-category-label">Category</label>
          <select id="student-feedback-category" hidden aria-hidden="true" tabindex="-1">
            ${cats.map((c) => '<option value="' + escapeHtml(c) + '">' + escapeHtml(c) + '</option>').join('')}
          </select>
          <div class="role-dropdown fb-cat-dropdown" id="student-feedback-dropdown">
            <button type="button" class="role-trigger" id="student-feedback-trigger"
              aria-haspopup="listbox" aria-expanded="false"
              aria-labelledby="student-feedback-category-label student-feedback-trigger-text">
              <span class="role-trigger-left">
                <span class="material-symbols-outlined role-trigger-icon" aria-hidden="true">${categoryIcon(cats[0])}</span>
                <span id="student-feedback-trigger-text">${escapeHtml(cats[0])}</span>
              </span>
              <span class="material-symbols-outlined role-trigger-chevron" aria-hidden="true">expand_more</span>
            </button>
            <div class="role-menu" role="listbox" aria-labelledby="student-feedback-category-label" hidden>
              ${cats.map((c, i) => `
                <button type="button" class="role-item${i === 0 ? ' is-active' : ''}" role="option"
                  aria-selected="${i === 0}" data-fb-cat="${escapeHtml(c)}">
                  <span class="role-item-left">
                    <span class="material-symbols-outlined role-item-icon" aria-hidden="true">${categoryIcon(c)}</span>
                    <span>${escapeHtml(c)}</span>
                  </span>
                  <span class="material-symbols-outlined role-item-check" aria-hidden="true">check_circle</span>
                </button>`).join('')}
            </div>
          </div>
        </div>
        <div class="field">
          <label for="student-feedback-message">What happened?</label>
          <textarea class="console-textarea" id="student-feedback-message" maxlength="500" rows="4"
            placeholder="Describe the problem (stall, order, price...)"></textarea>
        </div>
        <button type="submit" class="console-btn">Send to admin</button>
      </form>`;
    modal.classList.add('open');
    bindCategoryDropdown();
    setTimeout(() => document.getElementById('student-feedback-message')?.focus(), 50);
  }

  const CATEGORY_ICONS = {
    'Food quality': 'restaurant',
    'Pricing': 'payments',
    'Stall service': 'room_service',
    'Hygiene': 'cleaning_services',
    'App problem': 'bug_report',
    'Stall condition': 'storefront',
    'Damaged infrastructure': 'construction',
    'Water & electricity': 'bolt',
    'Cleanliness & pests': 'pest_control',
    'Safety hazard': 'warning',
    'Other facility issue': 'build',
    'Order problem': 'receipt_long',
    'Payment': 'account_balance_wallet',
    'Student behaviour': 'report',
    'Other': 'more_horiz'
  };

  function categoryIcon(cat) {
    return CATEGORY_ICONS[cat] || 'category';
  }

  // Custom dropdown with icons. The hidden <select> keeps the chosen value for submit.
  function bindCategoryDropdown() {
    const root = document.getElementById('student-feedback-dropdown');
    const select = document.getElementById('student-feedback-category');
    if (!root || !select) return;
    const trigger = root.querySelector('.role-trigger');
    const menu = root.querySelector('.role-menu');
    const items = Array.from(root.querySelectorAll('[data-fb-cat]'));

    function setOpen(open) {
      root.classList.toggle('is-open', open);
      menu.hidden = !open;
      trigger.setAttribute('aria-expanded', String(open));
      if (open) (items.find((i) => i.classList.contains('is-active')) || items[0])?.focus();
    }

    function choose(value) {
      select.value = value;
      trigger.querySelector('.role-trigger-icon').textContent = categoryIcon(value);
      document.getElementById('student-feedback-trigger-text').textContent = value;
      items.forEach((item) => {
        const active = item.dataset.fbCat === value;
        item.classList.toggle('is-active', active);
        item.setAttribute('aria-selected', String(active));
      });
    }

    trigger.addEventListener('click', () => setOpen(menu.hidden));
    items.forEach((item, idx) => {
      item.addEventListener('click', () => {
        choose(item.dataset.fbCat);
        setOpen(false);
        trigger.focus();
      });
      item.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          e.preventDefault();
          const next = (idx + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
          items[next].focus();
        }
      });
    });
    root.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !menu.hidden) {
        e.stopPropagation(); // close the menu, not the whole sheet
        setOpen(false);
        trigger.focus();
      }
    });
    // Close when tapping anywhere else in the sheet.
    root.closest('form')?.addEventListener('click', (e) => {
      if (!root.contains(e.target)) setOpen(false);
    });
  }

  document.getElementById('btn-profile-help')?.addEventListener('click', openFeedbackSheet);

  document.addEventListener('submit', (e) => {
    if (e.target.id !== 'student-feedback-form') return;
    e.preventDefault();
    const Store = window.MakanStore;
    if (!Store || !state.user) return;
    const err = document.getElementById('student-feedback-error');
    const res = Store.submitFeedback({
      fromEmail: state.user.email,
      category: document.getElementById('student-feedback-category').value,
      message: document.getElementById('student-feedback-message').value
    });
    if (!res.ok) {
      err.textContent = res.error;
      err.classList.add('visible');
      return;
    }
    closeSheetModal();
    showToast('Thanks! Your feedback was sent to the admin.');
  });

  document.getElementById('btn-profile-password')?.addEventListener('click', () => {
    navigate('reset-password');
  });

  document.getElementById('btn-profile-logout')?.addEventListener('click', () => {
    if (!state.user) return;
    App.logout();
    showToast('Logged out');
  });

  renderProfile();
  App.register('profile', renderProfile);
})();
