/* ==========================================================================
   MakanPintar: shared custom dropdown.
   Turns every <select> inside an .input-pill into the same dropdown design as
   the sign-in role picker (.role-dropdown in auth.css). The hidden <select>
   keeps the value, so forms still read select.value as before.
   Selects added later (sheets, re-rendered forms) are enhanced automatically.
   Exposes window.MakanDropdown.
   ========================================================================== */
(function () {
  'use strict';

  // Icon per option value. Unknown values fall back to the pill's lead icon.
  const ICONS = {
    // Roles
    Student: 'school',
    Vendor: 'storefront',
    Admin: 'admin_panel_settings',
    // Calendar entry types
    Holiday: 'beach_access',
    Exam: 'edit_note',
    Event: 'celebration',
    Break: 'free_breakfast',
    // Feedback categories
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
    'Other': 'more_horiz'
  };

  const instances = new Set();

  function closeAll(except) {
    instances.forEach((d) => {
      if (d !== except) d.setOpen(false);
    });
  }

  function enhance(selectEl) {
    const pill = selectEl.closest('.input-pill');
    if (!pill || pill.dataset.roleEnhanced || pill.dataset.dropdownEnhanced) return;
    pill.dataset.dropdownEnhanced = 'true';
    pill.classList.add('is-enhanced');
    selectEl.tabIndex = -1;

    const leadIcon = pill.querySelector('.lead-icon')?.textContent.trim() || 'expand_circle_down';
    const iconFor = (value) => selectEl.querySelector(`option[value="${CSS.escape(value)}"]`)?.dataset.icon
      || ICONS[value] || leadIcon;

    const root = document.createElement('div');
    root.className = 'role-dropdown select-dropdown';

    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'role-trigger';
    trigger.setAttribute('aria-haspopup', 'listbox');
    trigger.setAttribute('aria-expanded', 'false');

    // Clicking the field's <label for="..."> opens the dropdown instead of the hidden select.
    if (selectEl.id) {
      trigger.id = selectEl.id + '-trigger';
      document.querySelectorAll(`label[for="${CSS.escape(selectEl.id)}"]`).forEach((label) => {
        label.htmlFor = trigger.id;
      });
    }

    const triggerLeft = document.createElement('span');
    triggerLeft.className = 'role-trigger-left';
    const triggerIcon = document.createElement('span');
    triggerIcon.className = 'material-symbols-outlined role-trigger-icon';
    triggerIcon.setAttribute('aria-hidden', 'true');
    const triggerLabel = document.createElement('span');
    triggerLeft.append(triggerIcon, triggerLabel);

    const chevron = document.createElement('span');
    chevron.className = 'material-symbols-outlined role-trigger-chevron';
    chevron.setAttribute('aria-hidden', 'true');
    chevron.textContent = 'expand_more';
    trigger.append(triggerLeft, chevron);

    const menu = document.createElement('div');
    menu.className = 'role-menu';
    menu.setAttribute('role', 'listbox');
    menu.hidden = true;

    // Disabled options (e.g. "Choose a cafeteria") are placeholders, not choices.
    const items = Array.from(selectEl.options).filter((opt) => !opt.disabled).map((opt) => {
      const item = document.createElement('button');
      item.type = 'button';
      item.className = 'role-item';
      item.setAttribute('role', 'option');
      item.dataset.value = opt.value;

      const left = document.createElement('span');
      left.className = 'role-item-left';
      const icon = document.createElement('span');
      icon.className = 'material-symbols-outlined role-item-icon';
      icon.setAttribute('aria-hidden', 'true');
      icon.textContent = iconFor(opt.value);
      const text = document.createElement('span');
      text.textContent = opt.textContent;
      left.append(icon, text);

      const check = document.createElement('span');
      check.className = 'material-symbols-outlined role-item-check';
      check.setAttribute('aria-hidden', 'true');
      check.textContent = 'check_circle';

      item.append(left, check);
      item.addEventListener('click', () => {
        selectEl.value = opt.value;
        selectEl.dispatchEvent(new Event('input', { bubbles: true }));
        selectEl.dispatchEvent(new Event('change', { bubbles: true }));
        api.setOpen(false);
        trigger.focus();
      });
      menu.appendChild(item);
      return item;
    });

    function sync() {
      const opt = selectEl.options[selectEl.selectedIndex];
      const isPlaceholder = !opt || opt.disabled || opt.value === '';
      triggerIcon.textContent = isPlaceholder ? leadIcon : iconFor(opt.value);
      triggerLabel.textContent = opt ? opt.textContent : '';
      root.classList.toggle('is-placeholder', isPlaceholder);
      items.forEach((item) => {
        const active = !isPlaceholder && item.dataset.value === selectEl.value;
        item.classList.toggle('is-active', active);
        item.setAttribute('aria-selected', String(active));
      });
    }

    const api = {
      root,
      setOpen(open) {
        root.classList.toggle('is-open', open);
        menu.hidden = !open;
        trigger.setAttribute('aria-expanded', String(open));
        if (open) (items.find((i) => i.classList.contains('is-active')) || items[0])?.focus();
      }
    };

    trigger.addEventListener('click', (e) => {
      e.stopPropagation();
      const opening = menu.hidden;
      closeAll(api);
      api.setOpen(opening);
    });

    items.forEach((item, idx) => {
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
        e.stopPropagation(); // close only the menu, not the sheet around it
        api.setOpen(false);
        trigger.focus();
      }
    });

    selectEl.addEventListener('change', sync);
    selectEl.form?.addEventListener('reset', () => setTimeout(sync, 0));

    root.append(trigger, menu);
    pill.after(root);
    instances.add(api);
    sync();
  }

  function enhanceAll(scope) {
    (scope || document).querySelectorAll('.input-pill select').forEach(enhance);
    // Forget dropdowns whose sheet or form was removed from the page.
    instances.forEach((d) => {
      if (!d.root.isConnected) instances.delete(d);
    });
  }

  document.addEventListener('click', (e) => {
    if (!e.target.closest('.role-dropdown')) closeAll(null);
  });

  function start() {
    enhanceAll(document);
    new MutationObserver(() => enhanceAll(document)).observe(document.body, { childList: true, subtree: true });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();

  window.MakanDropdown = { enhance, enhanceAll, ICONS };
})();
