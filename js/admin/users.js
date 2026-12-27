/* ==========================================================================
   MakanPintar: Admin Users tab
   Search and filter accounts; suspend or reactivate students and vendors.
   ========================================================================== */
(function () {
  'use strict';

  const Shell = window.MakanShell;
  const Store = window.MakanStore;
  const Auth = window.MakanAuth;
  if (!Shell || !Store || !Auth) return;

  const { escapeHtml, getInitials, showToast } = Shell;

  const filters = { q: '', role: 'all', status: 'all' };

  const ROLE_ICON = { Student: 'school', Vendor: 'storefront', Admin: 'admin_panel_settings' };

  function userRow(u, me) {
    const status = Auth.statusOf(u);
    const isMe = String(u.email).toLowerCase() === String(me.email).toLowerCase();
    const stall = u.role === 'Vendor' ? Store.getStallByVendor(u.email) : null;
    let action = '';
    if (u.role !== 'Admin') {
      action = status === 'suspended'
        ? `<button type="button" class="console-btn console-btn--small console-btn--secondary" data-user-reactivate="${escapeHtml(u.email)}">Reactivate</button>`
        : `<button type="button" class="console-btn console-btn--small console-btn--ghost-danger" data-user-suspend="${escapeHtml(u.email)}">Suspend</button>`;
    }
    return `
      <article class="admin-user-row${status === 'suspended' ? ' is-suspended' : ''}">
        <div class="admin-user-avatar">${escapeHtml(getInitials(u.name))}</div>
        <div class="admin-user-text">
          <div class="admin-user-name">${escapeHtml(u.name)}${isMe ? ' <span class="admin-user-me">(you)</span>' : ''}</div>
          <div class="admin-user-email">${escapeHtml(u.email)}</div>
          <div class="admin-user-tags">
            <span class="status-pill"><span class="material-symbols-outlined" aria-hidden="true">${ROLE_ICON[u.role] || 'badge'}</span>${escapeHtml(u.role)}</span>
            <span class="status-pill st-${status}">${status === 'suspended' ? 'Suspended' : 'Active'}</span>
            ${stall ? `<span class="status-pill st-${stall.status}">${escapeHtml(stall.name)}</span>` : ''}
          </div>
        </div>
        ${action}
      </article>`;
  }

  function render() {
    const list = document.getElementById('admin-users-list');
    if (!list) return;
    const me = Shell.currentUser();
    if (!me) return;
    const q = filters.q.trim().toLowerCase();
    const users = Auth.loadUsers();
    const shown = users
      .filter((u) => filters.role === 'all' || u.role === filters.role)
      .filter((u) => filters.status === 'all' || Auth.statusOf(u) === filters.status)
      .filter((u) => !q || String(u.name).toLowerCase().includes(q) || String(u.email).toLowerCase().includes(q))
      .sort((a, b) => String(a.role).localeCompare(String(b.role)) || String(a.name).localeCompare(String(b.name)));

    const sub = document.getElementById('admin-users-sub');
    if (sub) sub.textContent = shown.length + ' of ' + users.length + (users.length === 1 ? ' account' : ' accounts');

    list.innerHTML = shown.length
      ? shown.map((u) => userRow(u, me)).join('')
      : '<div class="console-empty">No users match these filters.</div>';

    updateFilterBadge();
  }

  // Role and status filters live in a collapsible panel; the badge shows how many are on.
  function activeFilterCount() {
    return (filters.role !== 'all' ? 1 : 0) + (filters.status !== 'all' ? 1 : 0);
  }

  function updateFilterBadge() {
    const btn = document.getElementById('btn-users-filter');
    const badge = document.getElementById('users-filter-badge');
    const count = activeFilterCount();
    if (badge) {
      badge.textContent = String(count);
      badge.hidden = count === 0;
    }
    if (btn) btn.classList.toggle('has-filters', count > 0);
  }

  function setPanelOpen(open) {
    const panel = document.getElementById('users-filter-panel');
    const btn = document.getElementById('btn-users-filter');
    if (!panel || !btn) return;
    panel.hidden = !open;
    btn.classList.toggle('is-open', open);
    btn.setAttribute('aria-expanded', String(open));
    btn.setAttribute('aria-label', open ? 'Hide filters' : 'Show filters');
  }

  function setActiveChip(groupId, attr, value) {
    document.querySelectorAll('#' + groupId + ' [' + attr + ']').forEach((chip) => {
      chip.classList.toggle('active', chip.getAttribute(attr) === value);
    });
  }

  document.getElementById('btn-users-filter')?.addEventListener('click', () => {
    const panel = document.getElementById('users-filter-panel');
    setPanelOpen(Boolean(panel && panel.hidden));
  });

  document.getElementById('btn-users-clear')?.addEventListener('click', () => {
    filters.role = 'all';
    filters.status = 'all';
    setActiveChip('users-role-filter', 'data-role-filter', 'all');
    setActiveChip('users-status-filter', 'data-status-filter', 'all');
    render();
  });

  document.getElementById('users-search')?.addEventListener('input', (e) => {
    filters.q = e.target.value;
    render();
  });

  document.getElementById('users-role-filter')?.addEventListener('click', (e) => {
    const chip = e.target.closest('[data-role-filter]');
    if (!chip) return;
    filters.role = chip.dataset.roleFilter;
    setActiveChip('users-role-filter', 'data-role-filter', filters.role);
    render();
  });

  document.getElementById('users-status-filter')?.addEventListener('click', (e) => {
    const chip = e.target.closest('[data-status-filter]');
    if (!chip) return;
    filters.status = chip.dataset.statusFilter;
    setActiveChip('users-status-filter', 'data-status-filter', filters.status);
    render();
  });

  document.getElementById('admin-users-list')?.addEventListener('click', async (e) => {
    const me = Shell.currentUser();
    if (!me) return;

    const suspendBtn = e.target.closest('[data-user-suspend]');
    if (suspendBtn) {
      const user = Auth.findUser(suspendBtn.dataset.userSuspend);
      if (!user) return;
      const effects = user.role === 'Vendor'
        ? 'They are signed out and cannot sign in. Their stall is hidden from students, and its open orders are cancelled.'
        : 'They are signed out and cannot sign in. Their open orders are cancelled.';
      const ok = await Shell.confirmSheet({
        title: 'Suspend ' + user.name + '?',
        text: effects,
        confirmLabel: 'Suspend account',
        danger: true
      });
      if (!ok) return;
      const res = Store.suspendUser(user.email, me.email);
      if (!res.ok) showToast(res.error);
      else Store.recordAdminAction(me.email, 'Suspended user: ' + user.name);
      if (res.ok) showToast(user.name + ' suspended' + (res.cancelled ? ' · ' + res.cancelled + ' open ' + (res.cancelled === 1 ? 'order' : 'orders') + ' cancelled' : ''));
      render();
      window.AdminMain?.updateBadges();
      return;
    }

    const reactivateBtn = e.target.closest('[data-user-reactivate]');
    if (reactivateBtn) {
      const user = Auth.findUser(reactivateBtn.dataset.userReactivate);
      if (!user) return;
      const res = Store.reactivateUser(user.email);
      showToast(res.ok ? user.name + ' reactivated' : res.error);
      if (res.ok) Store.recordAdminAction(me.email, 'Reactivated user: ' + user.name);
      render();
      window.AdminMain?.updateBadges();
    }
  });

  // Rendered inside the combined Manage tab (see js/admin/manage.js).
  window.AdminUsers = { render };
})();
