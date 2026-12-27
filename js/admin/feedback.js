/* ==========================================================================
   MakanPintar: Admin Feedback tab
   Complaints sent by students (Profile > Help & Support) and vendors
   (Profile > Help & Support), grouped by category.
   ========================================================================== */
(function () {
  'use strict';

  const Shell = window.MakanShell;
  const Store = window.MakanStore;
  if (!Shell || !Store) return;

  const { escapeHtml, timeAgo, showToast } = Shell;

  const CATEGORY_ICON = {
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

  const ROLE_ICON = { Student: 'school', Vendor: 'storefront' };

  const Filter = window.FeedbackFilter;
  if (!Filter) return;

  // panelOpen only controls the Filter card. "Clear filters" never changes it.
  const filters = Object.assign({}, Filter.DEFAULTS, { panelOpen: true });
  let searchTimer = null;

  // Every category both roles can pick, in a stable order.
  function allCategories() {
    const seen = [];
    Object.keys(Store.FEEDBACK_CATEGORIES).forEach((role) => {
      Store.FEEDBACK_CATEGORIES[role].forEach((c) => {
        if (!seen.includes(c)) seen.push(c);
      });
    });
    return seen;
  }

  function card(item) {
    const resolved = item.status === 'resolved';
    return `
      <article class="fb-card${resolved ? ' is-resolved' : ''}">
        <div class="fb-top">
          <span class="fb-from">${escapeHtml(item.fromName)}</span>
          <span class="status-pill">
            <span class="material-symbols-outlined" aria-hidden="true">${ROLE_ICON[item.role] || 'badge'}</span>${escapeHtml(item.role)}
          </span>
          <span class="status-pill ${resolved ? 'st-collected' : 'st-pending'}">${resolved ? 'Resolved' : 'Open'}</span>
          <span class="fb-time">${escapeHtml(timeAgo(item.createdAt))}</span>
        </div>
        <p class="fb-msg">${escapeHtml(item.message)}</p>
        <div class="fb-foot">
          <span class="fb-email">${escapeHtml(item.fromEmail)}</span>
          <button type="button" class="console-btn console-btn--small ${resolved ? 'console-btn--secondary' : ''}"
            data-fb-toggle="${escapeHtml(item.id)}" data-to="${resolved ? 'open' : 'resolved'}">
            ${resolved ? 'Reopen' : 'Mark resolved'}
          </button>
        </div>
      </article>`;
  }

  function group(category, items) {
    return `
      <div class="fb-group-head">
        <span class="fb-group-title">
          <span class="material-symbols-outlined" aria-hidden="true">${CATEGORY_ICON[category] || 'chat'}</span>
          ${escapeHtml(category)}
        </span>
        <span class="console-count">${items.length}</span>
      </div>
      <div class="fb-list">${items.map(card).join('')}</div>`;
  }

  function barRow(name, value, max) {
    const pct = max > 0 ? Math.max(4, Math.round((value / max) * 100)) : 0;
    return `
      <div class="bar-row">
        <div class="bar-row-top">
          <span class="bar-row-name">${escapeHtml(name)}</span>
          <span class="bar-row-value">${value}</span>
        </div>
        <div class="bar-track"><span class="bar-fill" style="width:${pct}%"></span></div>
      </div>`;
  }

  function render() {
    const body = document.getElementById('admin-feedback-body');
    if (!body) return;

    const all = Store.listFeedback();
    const stats = Store.feedbackStats();

    const sub = document.getElementById('admin-feedback-sub');
    if (sub) {
      sub.textContent = all.length
        ? stats.open + ' open · ' + stats.resolved + ' resolved'
        : 'No complaints yet';
    }

    // Typing in the search box re-renders the tab, so keep focus, cursor and scroll position.
    const active = document.activeElement;
    const hadSearchFocus = Boolean(active && active.id === 'fb-search');
    const selStart = hadSearchFocus ? active.selectionStart : null;
    const selEnd = hadSearchFocus ? active.selectionEnd : null;
    const scrollTop = body.scrollTop;
    // A render from another cause (another tab, a chip) must not drop text typed in the last 150 ms.
    if (hadSearchFocus) filters.search = active.value;

    const shown = Filter.apply(all, filters);
    const counts = Filter.counts(all, filters);
    const isDefault = Filter.isDefault(filters);
    const hasSearch = Boolean(filters.search.trim());

    const categories = allCategories().filter((c) => shown.some((f) => f.category === c));
    const groups = categories.map((c) => group(c, shown.filter((f) => f.category === c))).join('');

    const catMax = Math.max(0, ...Object.values(stats.byCategory));
    const breakdown = Object.keys(stats.byCategory).length
      ? allCategories()
          .filter((c) => stats.byCategory[c])
          .map((c) => barRow(c, stats.byCategory[c], catMax))
          .join('')
      : '<div class="console-empty">Complaints are grouped by category once they arrive.</div>';

    const chips = (groupName, attr, options) => `
      <div class="console-chip-row" role="group" aria-label="Filter by ${groupName}">
        ${options.map(([value, label]) => `
          <button type="button" class="console-chip${filters[attr] === value ? ' active' : ''}"
            data-fb-${attr}="${value}">${label}<span class="fb-chip-count"> (${counts[attr][value]})</span></button>`).join('')}
      </div>`;

    const clearBtn = (extraClass) => `
      <button type="button" class="fb-clear-btn${extraClass || ''}" data-fb-clear>Clear filters</button>`;

    const emptyText = all.length
      ? 'No complaints match these filters.'
      : 'Nothing yet. Students send complaints from Profile → Help &amp; Support, vendors from Profile → Send feedback.';

    body.innerHTML = `
      <div class="stat-grid">
        <div class="stat-card stat-card--warn">
          <span class="material-symbols-outlined stat-icon" aria-hidden="true">mark_email_unread</span>
          <span class="stat-value">${stats.open}</span>
          <span class="stat-label">Open complaints</span>
          <span class="stat-sub">${stats.total} received in total</span>
        </div>
        <div class="stat-card">
          <span class="material-symbols-outlined stat-icon" aria-hidden="true">task_alt</span>
          <span class="stat-value">${stats.resolved}</span>
          <span class="stat-label">Resolved</span>
          <span class="stat-sub">${all.filter((f) => f.role === 'Student').length} from students · ${all.filter((f) => f.role === 'Vendor').length} from vendors</span>
        </div>
      </div>

      <div class="console-card">
        <div class="console-card-title">By category</div>
        <div class="bar-list">${breakdown}</div>
      </div>

      <div class="console-card">
        <div class="fb-filter-head">
          <button type="button" class="fb-filter-toggle" data-fb-filter-toggle
            aria-expanded="${filters.panelOpen}" aria-controls="fb-filter-panel">
            <span class="console-card-title">Filter</span>
            <span class="fb-filter-summary">${filters.panelOpen ? '' : escapeHtml(Filter.summary(filters))}</span>
            <span class="material-symbols-outlined fb-filter-icon" aria-hidden="true">${filters.panelOpen ? 'expand_less' : 'expand_more'}</span>
          </button>
          ${isDefault ? '' : clearBtn()}
        </div>
        <div id="fb-filter-panel"${filters.panelOpen ? '' : ' hidden'}>
          <div class="fb-search">
            <span class="material-symbols-outlined fb-search-icon" aria-hidden="true">search</span>
            <input type="search" id="fb-search" class="fb-search-input" maxlength="80"
              placeholder="Search name, email or message" aria-label="Search complaints"
              value="${escapeHtml(filters.search)}" autocomplete="off">
            ${hasSearch ? '<button type="button" class="fb-search-clear" data-fb-search-clear aria-label="Clear search"><span class="material-symbols-outlined" aria-hidden="true">close</span></button>' : ''}
          </div>
          ${chips('sender', 'role', [['all', 'Everyone'], ['Student', 'Students'], ['Vendor', 'Vendors']])}
          ${chips('status', 'status', [['open', 'Open'], ['resolved', 'Resolved'], ['all', 'All']])}
        </div>
      </div>

      ${shown.length
        ? groups
        : `<div class="console-empty">${emptyText}${all.length && !isDefault ? clearBtn(' fb-clear-btn--block') : ''}</div>`}`;

    body.scrollTop = scrollTop;
    if (hadSearchFocus) {
      const input = document.getElementById('fb-search');
      if (input) {
        input.focus();
        try { input.setSelectionRange(selStart, selEnd); } catch { /* ignore */ }
      }
    }
  }

  // Keep panelOpen as it is: only role, status and search go back to the defaults.
  function clearFilters() {
    filters.role = Filter.DEFAULTS.role;
    filters.status = Filter.DEFAULTS.status;
    filters.search = Filter.DEFAULTS.search;
  }

  document.getElementById('admin-feedback-body')?.addEventListener('input', (e) => {
    if (e.target.id !== 'fb-search') return;
    const value = e.target.value;
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      filters.search = value;
      render();
    }, 150);
  });

  document.getElementById('admin-feedback-body')?.addEventListener('click', (e) => {
    if (e.target.closest('[data-fb-filter-toggle]')) {
      filters.panelOpen = !filters.panelOpen;
      render();
      return;
    }

    if (e.target.closest('[data-fb-clear]')) {
      clearTimeout(searchTimer);
      clearFilters();
      render();
      return;
    }

    if (e.target.closest('[data-fb-search-clear]')) {
      clearTimeout(searchTimer);
      filters.search = '';
      render();
      document.getElementById('fb-search')?.focus();
      return;
    }

    const roleChip = e.target.closest('[data-fb-role]');
    if (roleChip) {
      filters.role = roleChip.dataset.fbRole;
      render();
      return;
    }

    const statusChip = e.target.closest('[data-fb-status]');
    if (statusChip) {
      filters.status = statusChip.dataset.fbStatus;
      render();
      return;
    }

    const toggle = e.target.closest('[data-fb-toggle]');
    if (toggle) {
      const res = Store.setFeedbackStatus(toggle.dataset.fbToggle, toggle.dataset.to);
      if (!res.ok) showToast(res.error);
      else showToast(res.item.status === 'resolved' ? 'Marked resolved' : 'Reopened');
      render();
      window.AdminMain?.updateBadges();
    }
  });

  Shell.register('feedback', render);
  window.AdminFeedback = { render };
})();
