/* ==========================================================================
   MakanPintar: Vendor Stall tab
   Register a stall, see its approval status, edit details (resubmit after a
   rejection), and switch the stall Open / Closed once approved.
   ========================================================================== */
(function () {
  'use strict';

  const Shell = window.MakanShell;
  const Store = window.MakanStore;
  const Ctx = window.VendorCtx;
  const Form = window.VendorStallForm;
  if (!Shell || !Store || !Ctx || !Form) return;

  const { escapeHtml, formatTime, showToast } = Shell;

  // Skip re-rendering (and wiping a half-typed form) when nothing about the stall changed.
  let lastRenderKey = null;

  function statusCard(stall) {
    const map = {
      pending: {
        icon: 'hourglass_top', tone: ' is-warn', title: 'Waiting for admin approval',
        text: 'A campus admin reviews new stalls. Orders and the menu unlock once it is approved.'
      },
      rejected: {
        icon: 'error', tone: ' is-danger', title: 'Not approved yet',
        text: 'Update your details and resubmit. Your stall goes back to the approval queue.'
      },
      suspended: {
        icon: 'block', tone: ' is-danger', title: 'Stall suspended',
        text: 'Students cannot see your stall. Contact the campus admin.'
      }
    };
    const info = map[stall.status];
    if (!info) return '';
    return `
      <div class="console-card lock-card">
        <div class="lock-card-icon${info.tone}"><span class="material-symbols-outlined" aria-hidden="true">${info.icon}</span></div>
        <span class="status-pill st-${stall.status}">${escapeHtml(Ctx.STALL_STATUS_LABEL[stall.status])}</span>
        <div class="console-card-title">${escapeHtml(info.title)}</div>
        <p class="console-muted">${escapeHtml(info.text)}</p>
        ${stall.status === 'rejected' && stall.rejectReason
          ? `<div class="reason-note"><span class="material-symbols-outlined" aria-hidden="true">info</span><span>Admin: ${escapeHtml(stall.rejectReason)}</span></div>`
          : ''}
      </div>`;
  }

  function openToggleCard(stall) {
    return `
      <div class="console-card">
        <div class="v-toggle-row">
          <div>
            <div class="console-card-title">${stall.isOpen ? 'Stall is open' : 'Stall is closed'}</div>
            <p class="console-muted">${stall.isOpen
              ? 'Students can order from your menu.'
              : 'Students can see your menu but cannot order.'}</p>
          </div>
          <button type="button" class="profile-switch" id="stall-open-toggle" role="switch"
            aria-checked="${stall.isOpen ? 'true' : 'false'}" aria-label="Stall open for orders">
            <span class="profile-switch-knob"></span>
          </button>
        </div>
      </div>`;
  }

  // Optional fields only show once the vendor has filled them in.
  function stallExtraRows(stall) {
    return [['Cuisine', stall.cuisine], ['Hours', stall.openingHours], ['Phone', stall.phone]]
      .filter((row) => row[1])
      .map((row) => '<dt>' + row[0] + '</dt><dd>' + escapeHtml(row[1]) + '</dd>')
      .join('');
  }

  function detailsCard(stall) {
    return `
      <div class="console-card">
        <div class="console-section-head">
          <div class="console-card-title">${escapeHtml(stall.name)}</div>
          <span class="status-pill st-${stall.status}">${escapeHtml(Ctx.STALL_STATUS_LABEL[stall.status])}</span>
        </div>
        <dl class="console-detail-list">
          <dt>Cafeteria</dt><dd>${escapeHtml(stall.location)}</dd>
          <dt>Stall no.</dt><dd>${escapeHtml(stall.stallNo)}</dd>
          ${stallExtraRows(stall)}
          <dt>Directions</dt><dd>${escapeHtml(stall.description || 'None')}</dd>
          <dt>Submitted</dt><dd>${escapeHtml(formatTime(stall.createdAt))}</dd>
        </dl>
      </div>`;
  }

  function formHtml(stall, submitLabel, title) {
    return `
      <div class="console-card">
        <div class="console-card-title">${escapeHtml(title)}</div>
        <form class="console-form" id="stall-form" novalidate>
          ${Form.fieldsHtml(stall, 'stall')}
          <button type="submit" class="console-btn" id="btn-stall-submit">${escapeHtml(submitLabel)}</button>
        </form>
      </div>`;
  }

  function render() {
    const body = document.getElementById('vendor-stall-body');
    if (!body) return;
    const stall = Ctx.stall();
    const key = stall ? [stall.id, stall.status, stall.updatedAt, stall.isOpen].join('|') : 'none';
    if (key === lastRenderKey && body.childElementCount > 0) return;
    lastRenderKey = key;

    if (!stall) {
      body.innerHTML = `
        <div class="console-card lock-card">
          <div class="lock-card-icon"><span class="material-symbols-outlined" aria-hidden="true">add_business</span></div>
          <div class="console-card-title">Register your stall</div>
          <p class="console-muted">A campus admin checks your stall before students can see it. This usually takes a day.</p>
        </div>
        ${formHtml(null, 'Submit for approval', 'Stall details')}`;
      return;
    }

    if (stall.status === 'approved') {
      body.innerHTML = openToggleCard(stall) + formHtml(stall, 'Save changes', 'Stall details');
      return;
    }

    if (stall.status === 'suspended') {
      body.innerHTML = statusCard(stall) + detailsCard(stall);
      return;
    }

    if (stall.status === 'rejected') {
      body.innerHTML = statusCard(stall) + formHtml(stall, 'Resubmit for approval', 'Fix your details');
      return;
    }

    // pending
    body.innerHTML = statusCard(stall) + detailsCard(stall) + formHtml(stall, 'Update details', 'Edit details');
  }

  const body = document.getElementById('vendor-stall-body');

  body?.addEventListener('input', (e) => {
    const form = e.target.closest('#stall-form');
    if (form) Form.clearError(form);
  });

  body?.addEventListener('submit', (e) => {
    if (e.target.id !== 'stall-form') return;
    e.preventDefault();
    const user = Ctx.user();
    if (!user) return;
    const res = Form.save(e.target, user, Ctx.stall());
    if (!res.ok) {
      Form.showError(e.target, res.error);
      return;
    }
    showToast(res.message);
    lastRenderKey = null;
    render();
    window.VendorMain?.updateBadges();
  });

  body?.addEventListener('click', (e) => {
    const toggle = e.target.closest('#stall-open-toggle');
    if (!toggle) return;
    const user = Ctx.user();
    const stall = Ctx.stall();
    if (!user || !stall) return;
    const res = Store.setStallOpen(stall.id, user.email, !stall.isOpen);
    if (!res.ok) {
      showToast(res.error);
      return;
    }
    showToast(res.stall.isOpen ? 'Stall is open for orders' : 'Stall closed. Students cannot order.');
    lastRenderKey = null;
    render();
  });

  Shell.register('stall', render);
})();
