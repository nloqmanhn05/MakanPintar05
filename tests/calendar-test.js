// Run: node tests/calendar-test.js
// Covers the month grid maths and the HTML of the shared calendar component.
const fs = require('fs');
const path = require('path');
const assert = require('assert');

global.window = global;
(0, eval)(fs.readFileSync(path.join(__dirname, '..', 'src/js/core/calendar.js'), 'utf8'));
const C = window.MakanCalendar;

/* ---------- grid ---------- */
// May 2025 starts on a Thursday and has 31 days: Monday-first grid has 5 weeks.
const may = C.monthGrid(2025, 4);
assert.strictEqual(may.length, 5, 'May 2025 needs 5 rows');
assert(may.every((r) => r.length === 7), 'every row has 7 cells');
assert.strictEqual(may[0][0].key, '2025-04-28', 'row 1 starts on the Monday before the 1st');
assert.strictEqual(may[0][3].key, '2025-05-01');
assert.strictEqual(may[0][3].inMonth, true);
assert.strictEqual(may[0][0].inMonth, false);
assert.strictEqual(may[4][6].key, '2025-06-01', 'last cell is the Sunday after the 31st');

// February 2027 starts on a Monday and has 28 days: exactly 4 rows.
const feb = C.monthGrid(2027, 1);
assert.strictEqual(feb.length, 4);
assert.strictEqual(feb[0][0].key, '2027-02-01');

// A month that needs 6 rows (Sunday the 1st, 31 days): August 2027.
assert.strictEqual(C.monthGrid(2027, 7).length, 6);

// Year boundary.
const dec = C.monthGrid(2025, 11);
assert(dec.flat().some((c) => c.key === '2026-01-04'), 'December grid runs into January');
console.log('PASS month grid');

/* ---------- ranges ---------- */
const events = [
  { id: 'a', title: 'Break', type: 'Break', startDate: '2025-05-30', endDate: '2025-06-03', note: '' },
  { id: 'b', title: 'Exam', type: 'Exam', startDate: '2025-06-02', endDate: '2025-06-02', note: '<b>x</b>' }
];
assert.strictEqual(C.eventsOnDay(events, '2025-05-29').length, 0);
assert.strictEqual(C.eventsOnDay(events, '2025-05-30').length, 1, 'first day of range');
assert.strictEqual(C.eventsOnDay(events, '2025-05-31').length, 1, 'middle day of range (month boundary)');
assert.strictEqual(C.eventsOnDay(events, '2025-06-02').length, 2, 'overlapping entries');
assert.strictEqual(C.eventsOnDay(events, '2025-06-03').length, 1, 'last day of range');
assert.strictEqual(C.eventsOnDay(events, '2025-06-04').length, 0);
console.log('PASS multi-day ranges');

/* ---------- html ---------- */
const state = { year: 2025, month: 5, selected: '2025-06-02', today: '2025-06-01' };
const view = C.renderHtml(state, events, { mode: 'view' });
assert(view.includes('June 2025'), 'month title');
assert(view.includes('data-cal-day="2025-06-02"') && view.includes('is-selected'), 'selected day');
assert(view.includes('is-today'), 'today marker');
assert(view.includes('cal-t-break') && view.includes('cal-t-exam'), 'type colour classes');
assert(!view.includes('data-cal-add') && !view.includes('data-cal-edit'), 'view mode has no edit controls');
assert(view.includes('&lt;b&gt;x&lt;/b&gt;') && !view.includes('<b>x</b>'), 'note text is escaped');
assert(view.includes('aria-label="Previous month"') && view.includes('aria-pressed="true"'), 'aria attributes');
assert(/tabindex="0"[^>]*>/.test(view), 'selected day is focusable');

const edit = C.renderHtml(state, events, { mode: 'edit' });
assert(edit.includes('data-cal-add') && edit.includes('data-cal-edit="a"') && edit.includes('data-cal-delete="b"'), 'edit mode controls');

const empty = C.renderHtml({ ...state, selected: '2025-06-20' }, events, { mode: 'view', emptyText: 'Quiet day' });
assert(empty.includes('Quiet day'), 'empty text');
console.log('PASS calendar html');

/* ---------- vendor notice ---------- */
const ev = (id, title, s, e, note) => ({ id, title, type: 'Holiday', startDate: s, endDate: e || s, note: note || '' });
assert.strictEqual(C.nextNotice([], '2025-06-01'), null, 'no entries, no notice');
assert.strictEqual(C.nextNotice([ev('a', 'Far', '2025-06-20')], '2025-06-01'), null, 'outside the 7-day window');

const soon = C.nextNotice([ev('a', 'Raya', '2025-06-04')], '2025-06-01');
assert(soon.state === 'upcoming' && soon.days === 3 && soon.text === 'Raya starts in 3 days', 'upcoming text');
assert.strictEqual(C.nextNotice([ev('a', 'Raya', '2025-06-02')], '2025-06-01').text, 'Raya starts tomorrow');
assert.strictEqual(C.nextNotice([ev('a', 'Raya', '2025-06-08')], '2025-06-01').days, 7, 'edge of the window counts');
assert.strictEqual(C.nextNotice([ev('a', 'Raya', '2025-06-09')], '2025-06-01'), null, 'one day past the window');

const now = C.nextNotice([ev('a', 'Raya', '2025-06-01'), ev('b', 'Later', '2025-06-03')], '2025-06-01');
assert(now.state === 'today' && now.event.id === 'a' && now.text === 'Raya is on today', 'today wins over later');

const running = C.nextNotice([ev('a', 'Break', '2025-05-30', '2025-06-10', '')], '2025-06-01');
assert(running.state === 'today' && running.sub === 'Until 10 Jun', 'running range shows when it ends');
assert.strictEqual(C.nextNotice([ev('a', 'Past', '2025-05-20', '2025-05-25')], '2025-06-01'), null, 'past entries are ignored');
assert.strictEqual(C.whenText(ev('a', 'x', '2025-06-02'), '2025-06-01'), 'Tomorrow');
assert.strictEqual(C.whenText(ev('a', 'x', '2025-06-06'), '2025-06-01'), 'In 5 days');
assert.strictEqual(C.whenText(ev('a', 'x', '2025-05-30', '2025-06-02'), '2025-06-01'), 'Now');
console.log('PASS vendor notice');
