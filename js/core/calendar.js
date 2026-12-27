/* ==========================================================================
   MakanPintar: Month calendar (admin Posting tab and vendor Dashboard)
   mount(container, options) draws a month grid with one coloured dot per entry
   type, and the entries of the selected day underneath.
     options: { mode: 'view' | 'edit', getEvents: () => event[],
                onAdd(dateKey), onEdit(event), onDelete(event) }
   Styling lives in css/calendar.css. Exposes window.MakanCalendar.
   ========================================================================== */
(function () {
  'use strict';

  const TYPES = ['Holiday', 'Exam', 'Event', 'Break'];
  const TYPE_ICON = { Holiday: 'beach_access', Exam: 'edit_note', Event: 'celebration', Break: 'luggage' };
  const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August',
    'September', 'October', 'November', 'December'];

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function key(y, m, d) {
    return y + '-' + String(m + 1).padStart(2, '0') + '-' + String(d).padStart(2, '0');
  }

  function dateKey(date) {
    return key(date.getFullYear(), date.getMonth(), date.getDate());
  }

  function parseKey(k) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(k || ''));
    return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
  }

  function shiftKey(k, days) {
    const d = parseKey(k);
    d.setDate(d.getDate() + days);
    return dateKey(d);
  }

  // Weeks (Monday first) covering the month. Each cell: { key, day, inMonth }.
  function monthGrid(year, month) {
    const offset = (new Date(year, month, 1).getDay() + 6) % 7;
    const count = new Date(year, month + 1, 0).getDate();
    const weeks = Math.ceil((offset + count) / 7);
    const rows = [];
    for (let w = 0; w < weeks; w++) {
      const row = [];
      for (let c = 0; c < 7; c++) {
        const d = new Date(year, month, 1 - offset + w * 7 + c);
        row.push({ key: dateKey(d), day: d.getDate(), inMonth: d.getMonth() === month });
      }
      rows.push(row);
    }
    return rows;
  }

  // Entries covering a day, multi-day ranges included.
  function eventsOnDay(events, k) {
    return (events || []).filter((e) => e.startDate <= k && e.endDate >= k);
  }

  function rangeText(e) {
    const fmt = (k) => {
      const d = parseKey(k);
      return d.getDate() + ' ' + MONTHS[d.getMonth()].slice(0, 3);
    };
    return e.startDate === e.endDate ? fmt(e.startDate) : fmt(e.startDate) + ' to ' + fmt(e.endDate);
  }

  function daysBetween(fromKey, toKey) {
    return Math.round((parseKey(toKey) - parseKey(fromKey)) / 86400000);
  }

  // The one entry a vendor should hear about now: something running today wins,
  // otherwise the nearest entry starting within `windowDays` days. Returns null when quiet.
  function nextNotice(events, todayKey, windowDays) {
    const win = windowDays == null ? 7 : windowDays;
    const list = (events || []).slice().sort((a, b) =>
      a.startDate.localeCompare(b.startDate) || a.endDate.localeCompare(b.endDate));
    const running = list.filter((e) => e.startDate <= todayKey && e.endDate >= todayKey);
    if (running.length) {
      const e = running[0];
      const sub = e.endDate > todayKey ? 'Until ' + rangeText({ startDate: e.endDate, endDate: e.endDate }) : '';
      return { event: e, state: 'today', days: 0, text: e.title + ' is on today', sub: e.note || sub };
    }
    const soon = list.find((e) => e.startDate > todayKey && daysBetween(todayKey, e.startDate) <= win);
    if (!soon) return null;
    const days = daysBetween(todayKey, soon.startDate);
    const when = days === 1 ? 'tomorrow' : 'in ' + days + ' days';
    return { event: soon, state: 'upcoming', days, text: soon.title + ' starts ' + when, sub: soon.note || '' };
  }

  // "Today", "Tomorrow", "In 5 days" for the upcoming list.
  function whenText(e, todayKey) {
    if (e.startDate <= todayKey && e.endDate >= todayKey) return 'Now';
    const d = daysBetween(todayKey, e.startDate);
    return d === 1 ? 'Tomorrow' : 'In ' + d + ' days';
  }

  function typeClass(type) {
    return 'cal-t-' + String(type || '').toLowerCase();
  }

  function entryHtml(e, mode) {
    return `
      <li class="cal-entry ${typeClass(e.type)}">
        <span class="cal-entry-icon material-symbols-outlined" aria-hidden="true">${TYPE_ICON[e.type] || 'event'}</span>
        <div class="cal-entry-main">
          <div class="cal-entry-title">${esc(e.title)}</div>
          <div class="cal-entry-meta">${esc(e.type)} · ${esc(rangeText(e))}</div>
          ${e.note ? `<div class="cal-entry-note">${esc(e.note)}</div>` : ''}
        </div>
        ${mode === 'edit' ? `
          <div class="cal-entry-actions">
            <button type="button" class="cal-icon-btn" data-cal-edit="${esc(e.id)}" aria-label="Edit ${esc(e.title)}">
              <span class="material-symbols-outlined" aria-hidden="true">edit</span></button>
            <button type="button" class="cal-icon-btn cal-icon-btn--danger" data-cal-delete="${esc(e.id)}" aria-label="Delete ${esc(e.title)}">
              <span class="material-symbols-outlined" aria-hidden="true">delete</span></button>
          </div>` : ''}
      </li>`;
  }

  // Pure renderer: state { year, month, selected, today }.
  function renderHtml(state, events, options) {
    const o = options || {};
    const mode = o.mode === 'edit' ? 'edit' : 'view';
    const grid = monthGrid(state.year, state.month);
    const selectedEvents = eventsOnDay(events, state.selected);

    const head = WEEKDAYS.map((w) => `<span class="cal-weekday" aria-hidden="true">${w}</span>`).join('');
    const cells = grid.map((row) => row.map((cell) => {
      const todays = eventsOnDay(events, cell.key);
      const types = TYPES.filter((t) => todays.some((e) => e.type === t));
      const dots = types.map((t) => `<span class="cal-dot ${typeClass(t)}"></span>`).join('');
      const label = parseKey(cell.key).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) +
        (todays.length ? ', ' + todays.map((e) => e.type + ': ' + e.title).join('; ') : ', no entries');
      const cls = ['cal-day'];
      if (!cell.inMonth) cls.push('is-out');
      if (cell.key === state.today) cls.push('is-today');
      if (cell.key === state.selected) cls.push('is-selected');
      return `<button type="button" class="${cls.join(' ')}" data-cal-day="${cell.key}" ` +
        `aria-label="${esc(label)}" aria-pressed="${cell.key === state.selected}" ` +
        `tabindex="${cell.key === state.selected ? '0' : '-1'}">` +
        `<span class="cal-day-num">${cell.day}</span><span class="cal-dots">${dots}</span></button>`;
    }).join('')).join('');

    const legend = TYPES.map((t) => `<span class="cal-legend-item"><span class="cal-dot ${typeClass(t)}"></span>${t}</span>`).join('');
    const selDate = parseKey(state.selected);
    const selTitle = selDate.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });

    return `
      <div class="cal">
        <div class="cal-head">
          <button type="button" class="cal-icon-btn" data-cal-prev aria-label="Previous month">
            <span class="material-symbols-outlined" aria-hidden="true">chevron_left</span></button>
          <div class="cal-title" aria-live="polite">${MONTHS[state.month]} ${state.year}</div>
          <button type="button" class="cal-icon-btn" data-cal-next aria-label="Next month">
            <span class="material-symbols-outlined" aria-hidden="true">chevron_right</span></button>
        </div>
        <div class="cal-weekdays">${head}</div>
        <div class="cal-grid" role="group" aria-label="${MONTHS[state.month]} ${state.year}">${cells}</div>
        <div class="cal-legend">${legend}</div>
        <div class="cal-detail">
          <div class="cal-detail-head">
            <span class="cal-detail-title">${esc(selTitle)}</span>
            <button type="button" class="cal-today-btn" data-cal-today>Today</button>
          </div>
          ${selectedEvents.length
            ? `<ul class="cal-entries">${selectedEvents.map((e) => entryHtml(e, mode)).join('')}</ul>`
            : `<p class="cal-empty">${esc(o.emptyText || 'Nothing posted for this day.')}</p>`}
          ${mode === 'edit' ? `<button type="button" class="console-btn" data-cal-add>
            <span class="material-symbols-outlined" aria-hidden="true">add</span>Add entry on this day</button>` : ''}
        </div>
      </div>`;
  }

  function mount(container, options) {
    const o = options || {};
    const now = new Date();
    const state = { year: now.getFullYear(), month: now.getMonth(), selected: dateKey(now), today: dateKey(now) };
    let focusAfter = false;

    function events() {
      return typeof o.getEvents === 'function' ? o.getEvents() || [] : [];
    }

    function render() {
      state.today = dateKey(new Date());
      container.innerHTML = renderHtml(state, events(), o);
      if (focusAfter) {
        focusAfter = false;
        container.querySelector('.cal-day.is-selected')?.focus();
      }
    }

    function select(k, keepFocus) {
      const d = parseKey(k);
      if (!d) return;
      state.selected = k;
      state.year = d.getFullYear();
      state.month = d.getMonth();
      focusAfter = Boolean(keepFocus);
      render();
    }

    function moveMonth(delta) {
      const d = new Date(state.year, state.month + delta, 1);
      state.year = d.getFullYear();
      state.month = d.getMonth();
      // Keep the selected day inside the shown month.
      const sel = parseKey(state.selected);
      const last = new Date(state.year, state.month + 1, 0).getDate();
      state.selected = key(state.year, state.month, Math.min(sel ? sel.getDate() : 1, last));
      render();
    }

    container.addEventListener('click', (e) => {
      const day = e.target.closest('[data-cal-day]');
      if (day) return select(day.dataset.calDay, true);
      if (e.target.closest('[data-cal-prev]')) return moveMonth(-1);
      if (e.target.closest('[data-cal-next]')) return moveMonth(1);
      if (e.target.closest('[data-cal-today]')) return select(dateKey(new Date()), false);
      if (e.target.closest('[data-cal-add]')) {
        if (typeof o.onAdd === 'function') o.onAdd(state.selected);
        return undefined;
      }
      const edit = e.target.closest('[data-cal-edit]');
      const del = e.target.closest('[data-cal-delete]');
      const btn = edit || del;
      if (btn) {
        const id = btn.dataset.calEdit || btn.dataset.calDelete;
        const ev = events().find((x) => x.id === id);
        if (!ev) return undefined;
        if (edit && typeof o.onEdit === 'function') o.onEdit(ev);
        if (del && typeof o.onDelete === 'function') o.onDelete(ev);
      }
      return undefined;
    });

    // Arrow keys move through the days, Home / End jump to the ends of the week.
    container.addEventListener('keydown', (e) => {
      const day = e.target.closest && e.target.closest('[data-cal-day]');
      if (!day) return;
      const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
      if (step) {
        e.preventDefault();
        select(shiftKey(day.dataset.calDay, step), true);
      }
    });

    render();
    return { render, select, state };
  }

  window.MakanCalendar = {
    TYPES, TYPE_ICON, monthGrid, eventsOnDay, rangeText, nextNotice, whenText, typeClass, renderHtml, mount
  };
})();
