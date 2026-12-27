/* ==========================================================================
   MakanPintar: Admin Approvals tab
   Approve a pending stall, or reject it with a reason the vendor can see.
   ========================================================================== */
(function () {
  'use strict';

  const Shell = window.MakanShell;
  const Store = window.MakanStore;
  const Auth = window.MakanAuth;
  if (!Shell || !Store) return;

  const { escapeHtml, formatTime, showToast } = Shell;

  const STATUS_LABEL = {
    pending: 'Pending',
    approved: 'Approved',
    rejected: 'Rejected',
    suspended: 'Suspended'
  };

  const QUICK_REASONS = ['Stall number not found', 'Please use your real stall name', 'Wrong cafeteria'];

  function vendorLine(stall) {
    const vendor = Auth ? Auth.findUser(stall.vendorEmail) : null;
    const name = vendor ? vendor.name : 'Unknown vendor';
    return escapeHtml(name) + ' · ' + escapeHtml(stall.vendorEmail);
  }

  function pendingCard(stall) {
    return `
      <article class="console-card">
        <div class="console-section-head">
          <div class="console-card-title">${escapeHtml(stall.name)}</div>
          <span class="status-pill st-pending">Pending</span>
        </div>
        <dl class="console-detail-list">
          <dt>Vendor</dt><dd>${vendorLine(stall)}</dd>
          <dt>Cafeteria</dt><dd>${escapeHtml(stall.location)}</dd>
          <dt>Stall no.</dt><dd>${escapeHtml(stall.stallNo)}</dd>
          <dt>Directions</dt><dd>${escapeHtml(stall.description || 'None')}</dd>
          <dt>Submitted</dt><dd>${escapeHtml(formatTime(stall.updatedAt || stall.createdAt))}</dd>
        </dl>
        <div class="console-actions">
          <button type="button" class="console-btn console-btn--small console-btn--ghost-danger" data-stall-reject="${escapeHtml(stall.id)}">Reject</button>
          <button type="button" class="console-btn console-btn--small" data-stall-approve="${escapeHtml(stall.id)}">
            <span class="material-symbols-outlined" aria-hidden="true">check</span>Approve
          </button>
        </div>
      </article>`;
  }

  function stallRow(stall) {
    return `
      <div class="admin-stall-row">
        <div class="admin-stall-text">
          <div class="admin-stall-name">${escapeHtml(stall.name)}</div>
          <div class="admin-stall-sub">${escapeHtml(Store.stallLocationText(stall))} · ${escapeHtml(stall.vendorEmail)}</div>
          ${stall.status === 'rejected' && stall.rejectReason ? `<div class="admin-stall-reason">Reason: ${escapeHtml(stall.rejectReason)}</div>` : ''}
        </div>
        <span class="status-pill st-${stall.status}">${STATUS_LABEL[stall.status] || escapeHtml(stall.status)}</span>
      </div>`;
  }

  function render() {
    const body = document.getElementById('admin-approvals-body');
    if (!body) return;
    const stalls = Store.listStalls();
    const pending = stalls.filter((s) => s.status === 'pending').sort((a, b) => (a.updatedAt || 0) - (b.updatedAt || 0));
    const others = stalls.filter((s) => s.status !== 'pending').sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));

    const sub = document.getElementById('admin-approvals-sub');
    if (sub) sub.textContent = pending.length ? pending.length + ' waiting for review' : 'All caught up';

    body.innerHTML = `
      <div class="console-section-head">
        <span class="console-section-title">Waiting for review</span>
        <span class="console-count">${pending.length}</span>
      </div>
      ${pending.length
        ? pending.map(pendingCard).join('')
        : '<div class="console-empty">No stalls waiting. New vendor stalls show up here.</div>'}
      <div class="console-section-head">
        <span class="console-section-title">All vendor stalls</span>
        <span class="console-count">${others.length}</span>
      </div>
      ${others.length
        ? `<div class="console-card admin-stall-list">${others.map(stallRow).join('')}</div>`
        : '<div class="console-empty">No reviewed stalls yet.</div>'}`;
  }

  function logAction(text) {
    const me = Shell.currentUser();
    if (me) Store.recordAdminAction(me.email, text);
  }

  document.getElementById('admin-approvals-body')?.addEventListener('click', async (e) => {
    const approveBtn = e.target.closest('[data-stall-approve]');
    if (approveBtn) {
      const res = Store.approveStall(approveBtn.dataset.stallApprove);
      showToast(res.ok ? res.stall.name + ' approved and live for students' : res.error);
      if (res.ok) logAction('Approved stall: ' + res.stall.name);
      render();
      window.AdminMain?.updateBadges();
      return;
    }
    const rejectBtn = e.target.closest('[data-stall-reject]');
    if (rejectBtn) {
      const stall = Store.getStall(rejectBtn.dataset.stallReject);
      if (!stall) return;
      const reason = await Shell.askReason({
        title: 'Reject ' + stall.name,
        subtitle: 'The vendor sees this reason and can fix the details and resubmit.',
        placeholder: 'What should the vendor fix?',
        confirmLabel: 'Reject stall',
        quickReasons: QUICK_REASONS
      });
      if (!reason) return;
      const res = Store.rejectStall(stall.id, reason);
      showToast(res.ok ? stall.name + ' rejected' : res.error);
      if (res.ok) logAction('Rejected stall: ' + stall.name);
      render();
      window.AdminMain?.updateBadges();
    }
  });

  // Rendered inside the combined Manage tab (see js/admin/manage.js).
  window.AdminApprovals = { render };
})();
