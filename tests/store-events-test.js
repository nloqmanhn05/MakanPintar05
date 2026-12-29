// Run: node tests/store-events-test.js
// Covers calendar entries (admin-only writes, validation, upcoming filter),
// the demo seed and the vendor dashboard numbers.
const fs = require('fs');
const path = require('path');
const assert = require('assert');

function makeStorage() {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k)
  };
}
global.window = global;
global.localStorage = makeStorage();
global.sessionStorage = makeStorage();

function load(file) {
  (0, eval)(fs.readFileSync(path.join(__dirname, '..', 'src', file), 'utf8'));
}

(async () => {
  load('js/core/auth-store.js');
  await window.MakanAuthReady;
  load('js/core/data.js');
  load('js/core/store.js');
  const S = window.MakanStore;
  const Auth = window.MakanAuth;
  const admin = Auth.DEMO_ADMIN.email;
  const vendor = Auth.DEMO_VENDOR.email;
  const student = Auth.DEMO_ACCOUNT.email;
  const today = S.dateKey(Date.now());

  /* ---------- seed ---------- */
  assert(S.listEvents().length >= 3, 'demo entries are seeded');
  assert(S.listUpcoming(14).length >= 3, 'seeded entries fall in the next 14 days');
  console.log('PASS demo calendar entries are seeded');

  /* ---------- admin-only writes ---------- */
  const good = { title: 'Open day', type: 'Event', startDate: S.addDaysKey(today, 40), endDate: S.addDaysKey(today, 41), note: 'x' };
  assert(!S.addEvent(vendor, good).ok, 'vendor cannot post');
  assert(!S.addEvent(student, good).ok, 'student cannot post');
  assert(!S.addEvent('nobody@x.my', good).ok, 'unknown user cannot post');
  const added = S.addEvent(admin, good);
  assert(added.ok, 'admin can post');
  assert(!S.updateEvent(added.event.id, vendor, good).ok, 'vendor cannot edit');
  assert(!S.removeEvent(added.event.id, vendor).ok, 'vendor cannot delete');
  console.log('PASS only admins can write');

  /* ---------- validation ---------- */
  const bad = (patch) => S.addEvent(admin, { ...good, ...patch });
  assert(!bad({ title: '  ' }).ok, 'empty title');
  assert(!bad({ title: 'x'.repeat(61) }).ok, 'long title');
  assert(!bad({ type: 'Party' }).ok, 'unknown type');
  assert(!bad({ startDate: '2025-02-30' }).ok, 'impossible date');
  assert(!bad({ startDate: 'tomorrow' }).ok, 'bad date text');
  assert(!bad({ startDate: '2030-05-10', endDate: '2030-05-09' }).ok, 'end before start');
  assert(!bad({ note: 'n'.repeat(201) }).ok, 'long note');
  const single = S.addEvent(admin, { title: 'One day', type: 'Holiday', startDate: '2030-05-10' });
  assert(single.ok && single.event.endDate === '2030-05-10', 'end defaults to start');
  console.log('PASS validation');

  /* ---------- update / remove ---------- */
  const upd = S.updateEvent(added.event.id, admin, { ...good, title: 'Open day 2' });
  assert(upd.ok && S.getEvent(added.event.id).title === 'Open day 2', 'update saves');
  assert(!S.updateEvent('nope', admin, good).ok, 'update unknown id');
  assert(S.removeEvent(added.event.id, admin).ok && !S.getEvent(added.event.id), 'remove works');
  assert(!S.removeEvent(added.event.id, admin).ok, 'remove twice fails');
  console.log('PASS update and remove');

  /* ---------- upcoming filter ---------- */
  const run = S.addEvent(admin, { title: 'Running', type: 'Break', startDate: S.addDaysKey(today, -3), endDate: S.addDaysKey(today, 2) });
  const far = S.addEvent(admin, { title: 'Far', type: 'Event', startDate: S.addDaysKey(today, 90), endDate: S.addDaysKey(today, 91) });
  const past = S.addEvent(admin, { title: 'Past', type: 'Event', startDate: S.addDaysKey(today, -9), endDate: S.addDaysKey(today, -8) });
  const titles = S.listUpcoming(14).map((e) => e.title);
  assert(titles.includes('Running'), 'a running multi-day entry counts');
  assert(!titles.includes('Far') && !titles.includes('Past'), 'far and past entries are excluded');
  assert(S.listUpcoming(0).some((e) => e.id === run.event.id), 'window of 0 days still shows today');
  assert(S.listUpcoming(100).some((e) => e.id === far.event.id), 'larger window includes far entry');
  assert(S.listUpcoming(14, S.addDaysKey(today, 80)).some((e) => e.id === far.event.id), 'custom start date');
  void past;
  console.log('PASS upcoming filter');

  /* ---------- vendor dashboard numbers ---------- */
  const stall = S.getStallByVendor(vendor);
  const meal = S.getVendorMeal('mi-demo-mee');
  const mk = () => S.createOrder({ studentEmail: student, meal, qty: 2 });
  const a = mk(); const b = mk(); const c = mk(); const d = mk();
  assert(a.ok && b.ok && c.ok && d.ok, 'orders created');
  const V = { type: 'vendor', email: vendor };
  S.transitionOrder(a.order.id, 'accepted', V);
  S.transitionOrder(a.order.id, 'preparing', V);
  S.transitionOrder(a.order.id, 'ready', V);
  assert(S.transitionOrder(a.order.id, 'collected', V).ok, 'a collected');
  S.transitionOrder(b.order.id, 'rejected', V, 'Sold out');
  S.transitionOrder(c.order.id, 'accepted', V);
  S.transitionOrder(c.order.id, 'cancelled', V, 'Gas ran out');
  // d stays pending

  const st = S.vendorStats(stall.id, 7);
  assert.strictEqual(st.todayTotal, 4, 'four orders today');
  assert.strictEqual(st.byStatus.collected, 1);
  assert.strictEqual(st.byStatus.rejected, 1);
  assert.strictEqual(st.byStatus.cancelled, 1);
  assert.strictEqual(st.byStatus.pending, 1);
  assert.strictEqual(st.revenue.today, 9, 'revenue counts the collected order only (2 x 4.50)');
  assert.strictEqual(st.revenue.week, 9);
  assert.strictEqual(st.revenue.month, 9);
  assert.strictEqual(st.labels.length, 7);
  assert.strictEqual(st.daily.length, 7);
  assert.strictEqual(st.daily[6], 4, 'today is the last bucket');
  assert.strictEqual(st.topItems[0].qty, 4, 'rejected and cancelled orders are not counted as sold (a + d)');
  assert.strictEqual(S.statsForStall(stall.id).revenue, st.revenue.today, 'matches the Orders tab number');

  // Older collected orders fall into the 7 / 30 day buckets only.
  const orders = JSON.parse(localStorage.getItem('mp_orders'));
  const DAY = 86400000;
  orders.push({ ...orders[0], id: 'old-10', status: 'collected', total: 10, createdAt: Date.now() - 10 * DAY });
  orders.push({ ...orders[0], id: 'old-40', status: 'collected', total: 20, createdAt: Date.now() - 40 * DAY });
  localStorage.setItem('mp_orders', JSON.stringify(orders));
  const st2 = S.vendorStats(stall.id, 30);
  assert.strictEqual(st2.revenue.today, 9);
  assert.strictEqual(st2.revenue.week, 9, '10-day-old order is outside 7 days');
  assert.strictEqual(st2.revenue.month, 19, '40-day-old order is outside 30 days');
  assert.strictEqual(st2.labels.length, 30);
  assert.strictEqual(S.vendorStats('no-such-stall', 7).todayTotal, 0, 'unknown stall is empty');
  console.log('PASS vendor stats');
})().catch((e) => {
  console.error('FAIL', e);
  process.exit(1);
});
