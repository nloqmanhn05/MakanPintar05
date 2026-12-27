/* ==========================================================================
   MakanPintar: Admin Stats > Posting
   Calendar plus a form to post, edit and delete holidays and campus events.
   Vendors see these entries on their Dashboard. Exposes window.AdminPosting.
   ========================================================================== */
(function () {
  'use strict';

  const Shell = window.MakanShell;
  const Store = window.MakanStore;
  const Cal = window.MakanCalendar;
  if (!Shell || !Store || !Cal) return;

  const { escapeHtml } = Shell;
  const calBox = document.getElementById('admin-posting-calendar');
  const upcomingBox = document.getElementById('admin-posting-upcoming');
  let calendar = null;

  function me() {
    return Shell.currentUser();
  }

  function formHtml(entry, defaultDate) {
    const e = entry || { title: '', type: 'Holiday', startDate: defaultDate, endDate: defaultDate, note: '' };
    const options = Store.EVENT_TYPES
      .map((t) => `<option value="${escapeHtml(t)}"${t === e.type ? ' selected' : ''}>${escapeHtml(t)}</option>`)
      .join('');
    return `
      <form class="console-form cal-form" id="event-form" novalidate>
        <div class="auth-error" id="event-error" role="alert" aria-live="polite"></div>
        <div class="field">
          <label for="event-title">Title</label>
          <div class="input-pill">
            <span class="material-symbols-outlined lead-icon">title</span>
            <input type="text" id="event-title" maxlength="60" value="${escapeHtml(e.title)}" placeholder="e.g. Semester break" required>
          </div>
        </div>
        <div class="field">
          <label for="event-type">Type</label>
          <div class="input-pill">
            <span class="material-symbols-outlined lead-icon">category</span>
            <select id="event-type">${options}</select>
            <span class="material-symbols-outlined" style="color:var(--outline);pointer-events:none;">expand_more</span>
          </div>
        </div>
        <div class="cal-form-row">
          <div class="field">
            <label for="event-start">Starts</label>
            <div class="input-pill"><input type="date" id="event-start" value="${escapeHtml(e.startDate)}" required></div>
          </div>
          <div class="field">
            <label for="event-end">Ends</label>
            <div class="input-pill"><input type="date" id="event-end" value="${escapeHtml(e.endDate)}" required></div>
          </div>
        </div>
        <div class="field">
          <label for="event-note">Note for vendors (optional)</label>
          <textarea class="console-textarea" id="event-note" maxlength="200" rows="3"
            placeholder="e.g. No classes. Expect fewer students.">${escapeHtml(e.note)}</textarea>
        </div>
        <button type="submit" class="console-btn">${entry ? 'Save changes' : 'Post entry'}</button>
      </form>`;
  }

  function openForm(entry, defaultDate) {
    const user = me();
    if (!user) return;
    const body = Shell.openSheet({
      title: entry ? 'Edit entry' : 'New entry',
      subtitle: 'Vendors see this on their Dashboard calendar.',
      html: formHtml(entry, defaultDate)
    });
    if (!body) return;
    const form = body.querySelector('#event-form');
    const err = body.querySelector('#event-error');
    const start = body.querySelector('#event-start');
    const end = body.querySelector('#event-end');

    form.addEventListener('input', () => err.classList.remove('visible'));
    // Moving the start past the end drags the end along, so a one-day entry stays easy.
    start.addEventListener('change', () => {
      if (!end.value || end.value < start.value) end.value = start.value;
    });

    form.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const input = {
        title: body.querySelector('#event-title').value,
        type: body.querySelector('#event-type').value,
        startDate: start.value,
        endDate: end.value,
        note: body.querySelector('#event-note').value
      };
      const res = entry ? Store.updateEvent(entry.id, user.email, input) : Store.addEvent(user.email, input);
      if (!res.ok) {
        err.textContent = res.error;
        err.classList.add('visible');
        return;
      }
      Store.recordAdminAction(user.email, (entry ? 'Updated calendar entry: ' : 'Posted calendar entry: ') + res.event.title);
      Shell.closeSheet();
      Shell.showToast(entry ? 'Entry updated' : 'Entry posted');
      if (calendar) calendar.select(res.event.startDate, false);
      render();
    });
    setTimeout(() => body.querySelector('#event-title')?.focus(), 50);
  }

  async function confirmDelete(entry) {
    const user = me();
    if (!user) return;
    const yes = await Shell.confirmSheet({
      title: 'Delete "' + entry.title + '"?',
      text: 'Vendors will no longer see it.',
      confirmLabel: 'Delete entry',
      danger: true
    });
    if (!yes) return;
    const res = Store.removeEvent(entry.id, user.email);
    if (!res.ok) {
      Shell.showToast(res.error);
      return;
    }
    Store.recordAdminAction(user.email, 'Deleted calendar entry: ' + entry.title);
    Shell.showToast('Entry deleted');
    render();
  }

  function renderUpcoming() {
    if (!upcomingBox) return;
    const list = Store.listUpcoming(30);
    upcomingBox.innerHTML = `
      <div class="console-card-title">Next 30 days</div>
      ${list.length
        ? `<ul class="cal-upcoming">${list.map((e) => `
            <li class="cal-entry cal-t-${escapeHtml(e.type.toLowerCase())}">
              <div class="cal-entry-main">
                <div class="cal-entry-title">${escapeHtml(e.title)}</div>
                <div class="cal-entry-meta">${escapeHtml(e.type)} · ${escapeHtml(Cal.rangeText(e))}</div>
              </div>
            </li>`).join('')}</ul>`
        : '<p class="console-muted">Nothing posted for the next 30 days.</p>'}`;
  }

  function render() {
    if (!calBox) return;
    if (!calendar) {
      calendar = Cal.mount(calBox, {
        mode: 'edit',
        getEvents: () => Store.listEvents(),
        emptyText: 'Nothing posted for this day.',
        onAdd: (day) => openForm(null, day),
        onEdit: (entry) => openForm(entry, entry.startDate),
        onDelete: confirmDelete
      });
    } else {
      calendar.render();
    }
    renderUpcoming();
  }

  window.AdminPosting = { render };
})();
