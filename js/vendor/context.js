/* ==========================================================================
   MakanPintar: Vendor console helpers shared by the vendor tabs.
   Exposes window.VendorCtx. Load after shell.js, before the vendor tabs.
   ========================================================================== */
(function () {
  'use strict';

  const Shell = window.MakanShell;
  const Store = window.MakanStore;
  if (!Shell || !Store) return;

  const { escapeHtml } = Shell;

  function user() {
    return Shell.currentUser();
  }

  function stall() {
    const u = user();
    return u ? Store.getStallByVendor(u.email) : null;
  }

  function isApproved(s) {
    return Boolean(s) && s.status === 'approved';
  }

  const STALL_STATUS_LABEL = {
    pending: 'Pending approval',
    approved: 'Approved',
    rejected: 'Not approved',
    suspended: 'Suspended'
  };

  // Shown on Orders and Menu until the stall is approved.
  function lockedHtml(s) {
    let icon = 'storefront';
    let tone = '';
    let title = 'Register your stall first';
    let text = 'Tell us where your stall is. A campus admin reviews it before students can order.';
    let reason = '';
    let cta = 'Register stall';

    if (s && s.status === 'pending') {
      icon = 'hourglass_top';
      tone = ' is-warn';
      title = 'Waiting for admin approval';
      text = 'Orders and the menu unlock as soon as a campus admin approves ' + s.name + '.';
      cta = 'View stall details';
    } else if (s && s.status === 'rejected') {
      icon = 'error';
      tone = ' is-danger';
      title = 'Your stall was not approved';
      text = 'Fix the details below and resubmit. It goes back to the approval queue.';
      reason = s.rejectReason;
      cta = 'Edit and resubmit';
    } else if (s && s.status === 'suspended') {
      icon = 'block';
      tone = ' is-danger';
      title = 'Your stall is suspended';
      text = 'Students cannot see your stall. Contact the campus admin.';
      cta = 'View stall';
    }

    return `
      <div class="console-card lock-card">
        <div class="lock-card-icon${tone}"><span class="material-symbols-outlined" aria-hidden="true">${icon}</span></div>
        <div class="console-card-title">${escapeHtml(title)}</div>
        <p class="console-muted">${escapeHtml(text)}</p>
        ${reason ? `<div class="reason-note"><span class="material-symbols-outlined" aria-hidden="true">info</span><span>Admin: ${escapeHtml(reason)}</span></div>` : ''}
        <button type="button" class="console-btn" data-nav="stall">${escapeHtml(cta)}</button>
      </div>`;
  }

  window.VendorCtx = { user, stall, isApproved, lockedHtml, STALL_STATUS_LABEL };
})();
