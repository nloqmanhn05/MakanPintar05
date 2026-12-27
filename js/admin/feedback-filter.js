/* ==========================================================================
   MakanPintar: Feedback filter logic (no DOM, so it can be tested in Node)
   Exposes window.FeedbackFilter. Load before feedback.js.
   ========================================================================== */
(function () {
  'use strict';

  const DEFAULTS = { role: 'all', status: 'open', search: '' };
  const ROLE_LABEL = { all: 'Everyone', Student: 'Students', Vendor: 'Vendors' };
  const STATUS_LABEL = { open: 'Open', resolved: 'Resolved', all: 'All' };

  function isResolved(item) {
    return item.status === 'resolved';
  }

  function matchesRole(item, role) {
    return role === 'all' || item.role === role;
  }

  function matchesStatus(item, status) {
    if (status === 'all') return true;
    return status === 'resolved' ? isResolved(item) : !isResolved(item);
  }

  function matchesSearch(item, search) {
    const q = String(search || '').trim().toLowerCase();
    if (!q) return true;
    return [item.fromName, item.fromEmail, item.message]
      .some((field) => String(field || '').toLowerCase().includes(q));
  }

  function apply(list, filters) {
    return list.filter((item) =>
      matchesRole(item, filters.role)
      && matchesStatus(item, filters.status)
      && matchesSearch(item, filters.search));
  }

  // Each chip's count uses the other filter and the search, so it matches what a tap would show.
  function counts(list, filters) {
    const searched = list.filter((item) => matchesSearch(item, filters.search));
    const byStatus = searched.filter((item) => matchesStatus(item, filters.status));
    const byRole = searched.filter((item) => matchesRole(item, filters.role));
    return {
      role: {
        all: byStatus.length,
        Student: byStatus.filter((i) => i.role === 'Student').length,
        Vendor: byStatus.filter((i) => i.role === 'Vendor').length
      },
      status: {
        open: byRole.filter((i) => !isResolved(i)).length,
        resolved: byRole.filter(isResolved).length,
        all: byRole.length
      }
    };
  }

  function isDefault(filters) {
    return filters.role === DEFAULTS.role
      && filters.status === DEFAULTS.status
      && !String(filters.search || '').trim();
  }

  function summary(filters) {
    const parts = [ROLE_LABEL[filters.role] || 'Everyone', STATUS_LABEL[filters.status] || 'Open'];
    const q = String(filters.search || '').trim();
    if (q) parts.push('"' + q + '"');
    return parts.join(' · ');
  }

  window.FeedbackFilter = { DEFAULTS, apply, counts, isDefault, summary };
})();
