/* ==========================================================================
   MakanPintar: Vendor Menu tab (add, edit, delete items)
   ========================================================================== */
(function () {
  'use strict';

  const Shell = window.MakanShell;
  const Store = window.MakanStore;
  const Ctx = window.VendorCtx;
  if (!Shell || !Store || !Ctx) return;

  const { escapeHtml, formatRM, showToast } = Shell;

  function setAddButton(visible) {
    const btn = document.getElementById('btn-menu-add');
    const spacer = document.getElementById('menu-add-spacer');
    if (btn) btn.hidden = !visible;
    if (spacer) spacer.hidden = visible;
  }

  function itemCard(item) {
    return `
      <article class="menu-item-card">
        <img class="menu-item-img" src="${escapeHtml(item.image || Store.PLACEHOLDER_IMAGE)}" alt="" loading="lazy">
        <div class="menu-item-info">
          <div class="menu-item-name">${escapeHtml(item.name)}</div>
          <div class="menu-item-desc">${escapeHtml(item.description || '1 serving')}</div>
          <div class="menu-item-meta">
            <span class="menu-item-price">${formatRM(item.price)}</span>
            <span class="menu-item-prep"><span class="material-symbols-outlined" aria-hidden="true">timer</span>${escapeHtml(item.prepTime)}</span>
          </div>
        </div>
        <div class="menu-item-actions">
          <button type="button" class="icon-btn" data-menu-edit="${escapeHtml(item.id)}" aria-label="Edit ${escapeHtml(item.name)}">
            <span class="material-symbols-outlined">edit</span>
          </button>
          <button type="button" class="icon-btn menu-item-delete" data-menu-delete="${escapeHtml(item.id)}" aria-label="Delete ${escapeHtml(item.name)}">
            <span class="material-symbols-outlined">delete</span>
          </button>
        </div>
      </article>`;
  }

  function render() {
    const body = document.getElementById('vendor-menu-body');
    if (!body) return;
    const stall = Ctx.stall();
    if (!Ctx.isApproved(stall)) {
      setAddButton(false);
      body.innerHTML = Ctx.lockedHtml(stall);
      return;
    }
    setAddButton(true);
    const items = Store.listMenuItems(stall.id);
    const sub = document.getElementById('vendor-menu-sub');
    if (sub) sub.textContent = items.length + (items.length === 1 ? ' item' : ' items') + ' · ' + stall.name;

    if (items.length === 0) {
      body.innerHTML = `
        <div class="console-card lock-card">
          <div class="lock-card-icon"><span class="material-symbols-outlined" aria-hidden="true">restaurant_menu</span></div>
          <div class="console-card-title">Add your first menu item</div>
          <p class="console-muted">Students see your items in Explore and Campus Stalls once you add them.</p>
          <button type="button" class="console-btn" data-menu-add>
            <span class="material-symbols-outlined" aria-hidden="true">add</span>Add item
          </button>
        </div>`;
      return;
    }

    body.innerHTML = `
      <div class="menu-item-list">${items.map(itemCard).join('')}</div>
      <button type="button" class="console-btn console-btn--secondary" data-menu-add>
        <span class="material-symbols-outlined" aria-hidden="true">add</span>Add another item
      </button>`;
  }

  function field(id, label, icon, attrs, value) {
    return `
      <div class="field">
        <label for="${id}">${label}</label>
        <div class="input-pill">
          <span class="material-symbols-outlined lead-icon">${icon}</span>
          <input id="${id}" ${attrs} value="${escapeHtml(value == null ? '' : value)}">
        </div>
      </div>`;
  }

  function openItemForm(item) {
    const stall = Ctx.stall();
    const user = Ctx.user();
    if (!Ctx.isApproved(stall) || !user) return;
    const editing = Boolean(item);
    const body = Shell.openSheet({
      title: editing ? 'Edit menu item' : 'Add menu item',
      subtitle: editing ? item.name : 'Shown to students at ' + stall.name,
      html: `
        <form class="console-form" id="menu-form" novalidate>
          <div class="auth-error" id="menu-error" role="alert" aria-live="polite"></div>
          ${field('menu-name', 'Item name', 'lunch_dining', 'type="text" maxlength="60" placeholder="e.g. Nasi Lemak Ayam" required', item && item.name)}
          ${field('menu-price', 'Price (RM)', 'payments', 'type="number" inputmode="decimal" min="0.10" max="100" step="0.10" placeholder="5.00" required', item ? item.price.toFixed(2) : '')}
          ${field('menu-prep', 'Prep time', 'timer', 'type="text" maxlength="20" placeholder="Fresh 3-5m"', item && item.prepTime)}
          <div class="field">
            <label for="menu-desc">Serving / description (optional)</label>
            <textarea class="console-textarea" id="menu-desc" maxlength="120" rows="2"
              placeholder="e.g. 1 plate (Rice + Ayam Goreng + Sambal)">${escapeHtml(item ? item.description : '')}</textarea>
          </div>
          ${field('menu-image', 'Photo link (optional)', 'image', 'type="url" spellcheck="false" placeholder="https://..."', item && item.image)}
          <p class="field-hint">No photo? A plain plate picture is shown instead.</p>
          <button type="submit" class="console-btn">${editing ? 'Save changes' : 'Add to menu'}</button>
        </form>`
    });
    if (!body) return;

    const form = body.querySelector('#menu-form');
    const errBox = body.querySelector('#menu-error');
    form.addEventListener('input', () => errBox.classList.remove('visible'));
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const input = {
        name: body.querySelector('#menu-name').value,
        price: body.querySelector('#menu-price').value,
        prepTime: body.querySelector('#menu-prep').value,
        description: body.querySelector('#menu-desc').value,
        image: body.querySelector('#menu-image').value
      };
      const res = editing
        ? Store.updateMenuItem(item.id, user.email, input)
        : Store.addMenuItem(stall.id, user.email, input);
      if (!res.ok) {
        errBox.textContent = res.error;
        errBox.classList.add('visible');
        return;
      }
      Shell.closeSheet();
      showToast(editing ? 'Saved ' + res.item.name : 'Added ' + res.item.name + ' · ' + formatRM(res.item.price));
      render();
    });
    setTimeout(() => body.querySelector('#menu-name')?.focus(), 50);
  }

  document.getElementById('btn-menu-add')?.addEventListener('click', () => openItemForm(null));

  document.getElementById('vendor-menu-body')?.addEventListener('click', async (e) => {
    if (e.target.closest('[data-menu-add]')) {
      openItemForm(null);
      return;
    }
    const editBtn = e.target.closest('[data-menu-edit]');
    if (editBtn) {
      const item = Store.getMenuItem(editBtn.dataset.menuEdit);
      if (item) openItemForm(item);
      return;
    }
    const delBtn = e.target.closest('[data-menu-delete]');
    if (delBtn) {
      const item = Store.getMenuItem(delBtn.dataset.menuDelete);
      const user = Ctx.user();
      if (!item || !user) return;
      const ok = await Shell.confirmSheet({
        title: 'Delete ' + item.name + '?',
        text: 'Students will no longer see it. Orders already placed are kept.',
        confirmLabel: 'Delete item',
        danger: true
      });
      if (!ok) return;
      const res = Store.deleteMenuItem(item.id, user.email);
      showToast(res.ok ? 'Deleted ' + item.name : res.error);
      render();
    }
  });

  Shell.register('menu', render);
})();
