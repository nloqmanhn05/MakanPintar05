/* ==========================================================================
   MakanPintar: Vendor console start-up (vendor.html)
   Guards the page for vendors, fills the profile, keeps badges and tab locks
   in sync, and announces new orders that arrive from student tabs.
   ========================================================================== */
(function () {
  'use strict';

  const Shell = window.MakanShell;
  const Store = window.MakanStore;
  const Ctx = window.VendorCtx;
  if (!Shell || !Store || !Ctx || !window.VendorStallForm) return;

  let knownPending = null;
  let knownStatus = null;

  function pendingOrderIds(stall) {
    if (!Ctx.isApproved(stall)) return new Set();
    return new Set(Store.ordersForStall(stall.id).filter((o) => o.status === 'pending').map((o) => o.id));
  }

  function updateBadges() {
    const stall = Ctx.stall();
    const locked = !Ctx.isApproved(stall);
    Shell.setTabLocked('orders', locked);
    Shell.setTabLocked('menu', locked);
    Shell.setBadge('nav-orders-badge', locked ? 0 : pendingOrderIds(stall).size);
  }

  function renderProfile(user) {
    document.getElementById('profile-initials').textContent = Shell.getInitials(user.name);
    document.getElementById('profile-name').textContent = user.name;
    document.getElementById('profile-email').textContent = user.email;
    document.getElementById('profile-role').textContent = user.role;
    renderStallCard();
  }

  /* ---------- Profile: stall card, today's summary ---------- */

  const Form = window.VendorStallForm;
  const { escapeHtml } = Shell;
  const stallBox = document.getElementById('profile-vendor-stall');
  let profileKey = null;

  function stallCardHtml(stall) {
    if (!stall) {
      return `
        <div class="console-card">
          <div class="console-card-title">No stall yet</div>
          <p class="console-muted">Register your stall so a campus admin can approve it.</p>
          <button type="button" class="console-btn" data-nav="stall">Register stall</button>
        </div>`;
    }
    const approved = Ctx.isApproved(stall);
    const toggle = approved ? `
        <div class="v-toggle-row v-toggle-row--profile">
          <div>
            <div class="v-toggle-title">${stall.isOpen ? 'Open for orders' : 'Closed'}</div>
            <p class="console-muted">${stall.isOpen ? 'Students can order now.' : 'Students cannot order.'}</p>
          </div>
          <button type="button" class="profile-switch" id="profile-open-toggle" role="switch"
            aria-checked="${stall.isOpen ? 'true' : 'false'}" aria-label="Stall open for orders">
            <span class="profile-switch-knob"></span>
          </button>
        </div>` : '';
    const note = stall.status === 'rejected' && stall.rejectReason
      ? `<div class="reason-note"><span class="material-symbols-outlined" aria-hidden="true">info</span><span>Admin: ${escapeHtml(stall.rejectReason)}</span></div>`
      : '';
    let summary = '';
    if (approved) {
      const s = Store.statsForStall(stall.id);
      summary = `
        <div class="v-today" aria-label="Today's summary">
          <div class="v-tile v-tile--wide">
            <span class="v-tile-label"><span class="material-symbols-outlined" aria-hidden="true">payments</span>Collected today</span>
            <span class="v-tile-value v-tile-value--big">${escapeHtml(Shell.formatRM(s.revenue))}</span>
          </div>
          <div class="v-tile">
            <span class="v-tile-label"><span class="material-symbols-outlined" aria-hidden="true">receipt_long</span>Orders</span>
            <span class="v-tile-value">${s.today}</span>
          </div>
          <div class="v-tile">
            <span class="v-tile-label"><span class="material-symbols-outlined" aria-hidden="true">hourglass_top</span>Open</span>
            <span class="v-tile-value">${s.open}</span>
          </div>
          <div class="v-tile">
            <span class="v-tile-label"><span class="material-symbols-outlined" aria-hidden="true">task_alt</span>Done</span>
            <span class="v-tile-value">${s.collected}</span>
          </div>
        </div>`;
    }
    return `
      <div class="console-card">
        <div class="console-section-head">
          <div class="console-card-title">${escapeHtml(stall.name)}</div>
          <span class="status-pill st-${stall.status}">${escapeHtml(Ctx.STALL_STATUS_LABEL[stall.status])}</span>
        </div>
        <p class="console-muted">${escapeHtml(Store.stallLocationText(stall))}</p>
        ${note}
        ${toggle}
        ${summary}
      </div>`;
  }

  function renderStallCard(force) {
    if (!stallBox) return;
    const stall = Ctx.stall();
    const stats = stall && Ctx.isApproved(stall) ? Store.statsForStall(stall.id) : null;
    const key = JSON.stringify([stall, stats]);
    if (!force && key === profileKey) return;
    profileKey = key;
    stallBox.innerHTML = stallCardHtml(stall);
    const label = document.getElementById('btn-edit-stall-label');
    if (label) label.textContent = stall ? 'Edit Stall Details' : 'Register Stall';
  }

  stallBox?.addEventListener('click', (e) => {
    if (!e.target.closest('#profile-open-toggle')) return;
    const user = Ctx.user();
    const stall = Ctx.stall();
    if (!user || !stall) return;
    const res = Store.setStallOpen(stall.id, user.email, !stall.isOpen);
    if (!res.ok) {
      Shell.showToast(res.error);
      return;
    }
    Shell.showToast(res.stall.isOpen ? 'Stall is open for orders' : 'Stall closed. Students cannot order.');
    renderStallCard(true);
  });

  document.getElementById('btn-edit-name')?.addEventListener('click', () => {
    Shell.openEditName((user) => renderProfile(user));
  });

  document.getElementById('btn-edit-stall')?.addEventListener('click', () => {
    const user = Ctx.user();
    const stall = Ctx.stall();
    if (!user) return;
    if (!stall) {
      Shell.navigate('stall');
      return;
    }
    if (stall.status === 'suspended') {
      Shell.showToast('Your stall is suspended. Contact the campus admin.');
      return;
    }
    const resubmit = stall.status === 'rejected';
    const body = Shell.openSheet({
      title: 'Edit stall details',
      subtitle: resubmit ? 'Saving sends your stall back for approval.' : '',
      html: `
        <form class="console-form" id="profile-stall-form" novalidate>
          ${Form.fieldsHtml(stall, 'pstall')}
          <button type="submit" class="console-btn">${resubmit ? 'Resubmit for approval' : 'Save changes'}</button>
        </form>`
    });
    if (!body) return;
    const form = body.querySelector('#profile-stall-form');
    form.addEventListener('input', () => Form.clearError(form));
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const res = Form.save(form, user, Ctx.stall());
      if (!res.ok) {
        Form.showError(form, res.error);
        return;
      }
      Shell.closeSheet();
      Shell.showToast(res.message);
      renderStallCard(true);
      updateBadgesAndSync();
    });
  });

  // Toasts for things that happened in another tab.
  function announceChanges() {
    const stall = Ctx.stall();
    const status = stall ? stall.status : 'none';
    if (knownStatus !== null && status !== knownStatus) {
      if (status === 'approved' && knownStatus === 'suspended') Shell.showToast('Your stall is active again. Open it in the Stall tab.');
      else if (status === 'approved') Shell.showToast('Your stall was approved! Orders and Menu are unlocked.');
      else if (status === 'rejected') Shell.showToast('Your stall was not approved. See the Stall tab.');
      else if (status === 'suspended') Shell.showToast('Your stall was suspended.');
    }
    knownStatus = status;

    const pending = pendingOrderIds(stall);
    if (knownPending) {
      const added = Store.ordersForStall(stall ? stall.id : '')
        .filter((o) => pending.has(o.id) && !knownPending.has(o.id));
      if (added.length === 1) Shell.showToast('New order ' + added[0].token + ': ' + added[0].qty + 'x ' + added[0].dish);
      else if (added.length > 1) Shell.showToast(added.length + ' new orders');
    }
    knownPending = pending;
  }

  // Called after this tab changes its own stall, so the next remote change is compared correctly.
  function syncKnown() {
    const stall = Ctx.stall();
    knownStatus = stall ? stall.status : 'none';
    knownPending = pendingOrderIds(stall);
  }

  function updateBadgesAndSync() {
    syncKnown();
    updateBadges();
  }

  window.VendorMain = { updateBadges: updateBadgesAndSync };

  // Help & Support: report stall or facility problems to the campus admin.
  document.getElementById('btn-profile-help')?.addEventListener('click', () => {
    const user = Ctx.user();
    if (!user) return;
    const cats = Store.FEEDBACK_CATEGORIES.Vendor;
    const body = Shell.openSheet({
      title: 'Help & Support',
      subtitle: 'Report a problem with your stall or its facilities',
      html: `
        <form class="console-form" id="vendor-feedback-form" novalidate>
          <div class="auth-error" id="vendor-feedback-error" role="alert" aria-live="polite"></div>
          <div class="field">
            <label for="vendor-feedback-category">Category</label>
            <div class="input-pill">
              <span class="material-symbols-outlined lead-icon">category</span>
              <select id="vendor-feedback-category">
                ${cats.map((c) => '<option value="' + Shell.escapeHtml(c) + '">' + Shell.escapeHtml(c) + '</option>').join('')}
              </select>
              <span class="material-symbols-outlined" style="color:var(--outline);pointer-events:none;">expand_more</span>
            </div>
          </div>
          <div class="field">
            <label for="vendor-feedback-message">What is the problem?</label>
            <textarea class="console-textarea" id="vendor-feedback-message" maxlength="500" rows="4"
              placeholder="Describe the problem (what, where, since when)"></textarea>
          </div>
          <button type="submit" class="console-btn">Send to admin</button>
        </form>`
    });
    if (!body) return;
    body.querySelector('#vendor-feedback-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const err = body.querySelector('#vendor-feedback-error');
      const res = Store.submitFeedback({
        fromEmail: user.email,
        category: body.querySelector('#vendor-feedback-category').value,
        message: body.querySelector('#vendor-feedback-message').value
      });
      if (!res.ok) {
        err.textContent = res.error;
        err.classList.add('visible');
        return;
      }
      Shell.closeSheet();
      Shell.showToast('Thanks! Your feedback was sent to the admin.');
    });
  });

  Shell.register('profile', () => {
    const user = Ctx.user();
    if (user) renderProfile(user);
  });

  Shell.onDataChange(() => {
    announceChanges();
    updateBadges();
  });

  Shell.start({
    role: 'Vendor',
    defaultView: () => (Ctx.isApproved(Ctx.stall()) ? 'orders' : 'stall'),
    onReady: (user) => {
      renderProfile(user);
      announceChanges();
      updateBadges();
    }
  });
})();
