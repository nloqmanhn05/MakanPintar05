/* ==========================================================================
   MakanPintar: Admin Manage tab
   Combines stall approvals and user accounts behind one segmented control.
   The two panels are rendered by approvals.js and users.js.
   ========================================================================== */
(function () {
  'use strict';

  const Shell = window.MakanShell;
  const Store = window.MakanStore;
  if (!Shell || !Store) return;

  let panel = 'approvals';

  function pendingCount() {
    return Store.listStalls().filter((s) => s.status === 'pending').length;
  }

  // Keeps the segment labels, counts and panel visibility in step with the data.
  function syncSegments() {
    const count = pendingCount();

    const badge = document.getElementById('seg-approvals-count');
    if (badge) {
      badge.textContent = String(count);
      badge.hidden = count === 0;
    }

    document.querySelectorAll('[data-manage-panel]').forEach((btn) => {
      const on = btn.dataset.managePanel === panel;
      btn.classList.toggle('active', on);
      btn.setAttribute('aria-selected', String(on));
    });

    const approvalsPanel = document.getElementById('manage-panel-approvals');
    const accountsPanel = document.getElementById('manage-panel-accounts');
    if (approvalsPanel) approvalsPanel.hidden = panel !== 'approvals';
    if (accountsPanel) accountsPanel.hidden = panel !== 'accounts';

    const sub = document.getElementById('admin-manage-sub');
    if (sub) {
      sub.textContent = count
        ? count + (count === 1 ? ' stall waiting' : ' stalls waiting') + ' for review'
        : 'Stall approvals and user accounts';
    }
  }

  function render() {
    syncSegments();
    if (panel === 'approvals') window.AdminApprovals?.render();
    else window.AdminUsers?.render();
  }

  document.getElementById('manage-segments')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-manage-panel]');
    if (!btn || btn.dataset.managePanel === panel) return;
    panel = btn.dataset.managePanel;
    render();
  });

  Shell.register('manage', render);
  window.AdminManage = { render, syncSegments };
})();
