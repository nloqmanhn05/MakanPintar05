/* ==========================================================================
   MakanPintar: Admin console start-up (admin.html)
   Guards the page for admins, fills the profile and keeps the Approvals badge live.
   ========================================================================== */
(function () {
  'use strict';

  const Shell = window.MakanShell;
  const Store = window.MakanStore;
  if (!Shell || !Store) return;

  let knownPending = null;
  let knownFeedback = null;

  function pendingStalls() {
    return Store.listStalls().filter((s) => s.status === 'pending');
  }

  function openFeedbackIds() {
    return new Set(Store.listFeedback().filter((f) => f.status !== 'resolved').map((f) => f.id));
  }

  function updateBadges() {
    Shell.setBadge('nav-manage-badge', pendingStalls().length);
    Shell.setBadge('nav-feedback-badge', Store.feedbackStats().open);
    // Keep the Approvals segment count and the profile to-do list in step.
    window.AdminManage?.syncSegments();
    renderAdminSummary();
  }

  // Short "what needs you next" card on the admin Profile tab.
  function renderAdminSummary() {
    const box = document.getElementById('profile-admin-summary');
    const me = Shell.currentUser();
    if (!box || !me) return;

    const pending = pendingStalls().length;
    const openFeedback = Store.feedbackStats().open;
    const last = Store.getLastAdminAction(me.email);

    const todo = [];
    if (pending) {
      todo.push('<button type="button" class="admin-todo-btn" data-nav="manage">' +
        pending + (pending === 1 ? ' stall to review' : ' stalls to review') + '</button>');
    }
    if (openFeedback) {
      todo.push('<button type="button" class="admin-todo-btn" data-nav="feedback">' +
        openFeedback + (openFeedback === 1 ? ' open complaint' : ' open complaints') + '</button>');
    }

    box.innerHTML =
      '<div class="console-card-title">What needs you</div>' +
      (todo.length
        ? '<p class="console-muted">' + todo.join(' · ') + '</p>'
        : '<p class="console-muted">Nothing waiting. Approvals and complaints are all cleared.</p>') +
      '<p class="admin-last-text">' +
      (last ? Shell.escapeHtml(last.text) : 'No admin actions recorded yet') +
      '</p>' +
      (last ? '<p class="console-muted">' + Shell.escapeHtml(Shell.timeAgo(last.at)) + '</p>' : '');
  }

  function renderProfile(user) {
    document.getElementById('profile-initials').textContent = Shell.getInitials(user.name);
    document.getElementById('profile-name').textContent = user.name;
    document.getElementById('profile-email').textContent = user.email;
    document.getElementById('profile-role').textContent = user.role;
    renderSummary(user);
  }

  // Pending work and the admin's own last action.
  function renderSummary(user) {
    const box = document.getElementById('profile-admin-summary');
    if (!box) return;
    const { escapeHtml } = Shell;
    const pending = pendingStalls().length;
    const feedback = Store.feedbackStats().open;
    const last = Store.getLastAdminAction(user.email);
    box.innerHTML = `
      <div class="console-card">
        <div class="console-card-title">Needs your attention</div>
        <table class="mini-table admin-todo">
          <thead><tr><th>Stalls to approve</th><th>Open feedback</th></tr></thead>
          <tbody><tr>
            <td class="mini-value"><button type="button" class="admin-todo-btn" data-nav="approvals" aria-label="${pending} stalls awaiting approval. Open Approvals">${pending}</button></td>
            <td class="mini-value">${feedback}</td>
          </tr></tbody>
        </table>
      </div>
      <div class="console-card">
        <div class="console-card-title">Last action</div>
        ${last
          ? `<p class="admin-last-text">${escapeHtml(last.text)}</p><p class="console-muted">${escapeHtml(Shell.timeAgo(last.at))}</p>`
          : '<p class="console-muted">No actions yet</p>'}
      </div>`;
  }

  document.getElementById('btn-edit-name')?.addEventListener('click', () => {
    Shell.openEditName((user) => renderProfile(user));
  });

  // Toast when a vendor in another tab submits a stall.
  function announceChanges() {
    const ids = new Set(pendingStalls().map((s) => s.id));
    if (knownPending) {
      const added = pendingStalls().filter((s) => !knownPending.has(s.id));
      if (added.length === 1) Shell.showToast('New stall to review: ' + added[0].name);
      else if (added.length > 1) Shell.showToast(added.length + ' new stalls to review');
    }
    knownPending = ids;

    const fb = openFeedbackIds();
    if (knownFeedback) {
      const addedFb = [...fb].filter((id) => !knownFeedback.has(id));
      if (addedFb.length === 1) Shell.showToast('New feedback from a user');
      else if (addedFb.length > 1) Shell.showToast(addedFb.length + ' new feedback messages');
    }
    knownFeedback = fb;
  }

  window.AdminMain = { updateBadges };

  Shell.register('profile', () => {
    const user = Shell.currentUser();
    if (user) renderProfile(user);
    renderAdminSummary();
  });

  Shell.onDataChange(() => {
    announceChanges();
    updateBadges();
  });

  Shell.start({
    role: 'Admin',
    defaultView: 'dashboard',
    onReady: (user) => {
      renderProfile(user);
      announceChanges();
      updateBadges();
    }
  });
})();
