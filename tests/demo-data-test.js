// Run: node tests/demo-data-test.js
// Covers the demo data: it is repeatable, valid, follows the calendar and never
// touches what is already stored.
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

const read = (key) => JSON.parse(localStorage.getItem(key) || '[]');

(async () => {
  load('js/core/auth-store.js');
  await window.MakanAuthReady;
  load('js/core/data.js');
  load('js/core/demo-data.js');

  // An order the user made before the demo data arrived must survive.
  const mine = { id: 'ord-mine', token: 'M99', dish: 'My order', stall: 'Mine', status: 'collected', total: 3, createdAt: Date.now() };
  localStorage.setItem('mp_orders', JSON.stringify([mine]));

  load('js/core/store.js');
  const S = window.MakanStore;
  const Auth = window.MakanAuth;
  const Demo = window.MakanDemoData;

  /* ---------- accounts ---------- */
  const users = Auth.loadUsers();
  assert.strictEqual(users.length, 3 + Auth.DEMO_EXTRA_ACCOUNTS.length, 'demo people were added');
  const zul = Auth.findUser('zul.hamid@student.upnm.edu.my');
  assert.strictEqual(Auth.statusOf(zul), 'suspended', 'one student is suspended');
  assert(await Auth.verifyPassword(Auth.findUser('ani.vendor@mealwise.my'), Auth.DEMO_EXTRA_PASSWORD), 'demo password works');
  console.log('PASS demo accounts');

  /* ---------- seeded and repeatable ---------- */
  assert.strictEqual(localStorage.getItem(Demo.FLAG), '1', 'seed flag set');
  const counts = () => ['mp_stalls', 'mp_menu_items', 'mp_events', 'mp_orders', 'mp_feedback'].map((k) => read(k).length);
  const first = counts();
  assert(first.every((n) => n > 0), 'every list has data: ' + first);
  assert(read('mp_orders').some((o) => o.id === 'ord-mine'), 'the existing order is kept');
  localStorage.removeItem(Demo.FLAG);
  assert(Demo.seed({}), 'seed runs again when the flag is cleared');
  assert.deepStrictEqual(counts(), first, 'seeding twice adds nothing');
  assert(!Demo.seed({}), 'seed does nothing once flagged');
  console.log('PASS seeded once, repeatable');

  /* ---------- stalls cover every approval state ---------- */
  const byStatus = {};
  S.listStalls().forEach((s) => { byStatus[s.status] = (byStatus[s.status] || 0) + 1; });
  assert.strictEqual(byStatus.approved, 3, 'three approved stalls');
  assert.strictEqual(byStatus.pending, 1, 'one pending stall');
  assert.strictEqual(byStatus.rejected, 1, 'one rejected stall');
  assert(S.listStalls().find((s) => s.status === 'rejected').rejectReason, 'rejected stall has a reason');
  assert.strictEqual(S.listPublicStalls().length, 3, 'students see the approved stalls');
  S.listStalls().forEach((s) => assert(s.statusHistory.length >= 1, 'status history exists'));
  console.log('PASS stalls');

  /* ---------- orders are valid ---------- */
  const orders = S.listOrders().filter((o) => o.id !== 'ord-mine');
  assert(orders.length > 500, 'a month of orders (got ' + orders.length + ')');
  const stallIds = new Set(S.listStalls().filter((s) => s.status === 'approved').map((s) => s.id));
  const items = new Map(read('mp_menu_items').map((i) => [i.id, i]));
  const emails = new Set(users.map((u) => u.email));
  const FLOW = { pending: ['accepted', 'rejected'], accepted: ['preparing', 'cancelled'], preparing: ['ready', 'cancelled'], ready: ['collected'] };
  const openTokens = new Set();
  orders.forEach((o) => {
    assert(stallIds.has(o.stallId), 'order belongs to an approved stall');
    const item = items.get(o.mealId);
    assert(item && item.stallId === o.stallId, 'order item belongs to its stall');
    assert(emails.has(o.studentEmail), 'order has a real student');
    assert.notStrictEqual(Auth.statusOf(Auth.findUser(o.studentEmail)), 'suspended', 'no orders from the suspended student');
    assert.strictEqual(o.total, Math.round(item.price * o.qty * 100) / 100, 'total = price x qty');
    assert(o.qty >= 1 && o.qty <= 3, 'qty in range');
    assert.strictEqual(o.history[0].status, 'pending', 'history starts pending');
    assert.strictEqual(o.history[o.history.length - 1].status, o.status, 'history ends at the status');
    for (let i = 1; i < o.history.length; i++) {
      assert(FLOW[o.history[i - 1].status].includes(o.history[i].status), 'valid step ' + o.history[i - 1].status + ' -> ' + o.history[i].status);
      assert(o.history[i].at >= o.history[i - 1].at, 'history is in time order');
    }
    if (o.status === 'rejected' || o.status === 'cancelled') assert(o.reason, 'reason on ' + o.status);
    if (S.isOpenStatus(o.status)) {
      const key = o.stallId + o.token;
      assert(!openTokens.has(key), 'open tokens are unique per stall');
      openTokens.add(key);
    }
  });
  assert(new Set(orders.map((o) => o.id)).size === orders.length, 'order ids are unique');
  const collected = orders.filter((o) => o.status === 'collected').length;
  assert(collected / orders.length > 0.8, 'most orders were collected');
  assert(orders.some((o) => o.status === 'rejected') && orders.some((o) => o.status === 'cancelled'), 'some rejected and cancelled');
  console.log('PASS orders are valid');

  /* ---------- live orders and the vendor Dashboard ---------- */
  const siti = S.getStallByVendor(Auth.DEMO_VENDOR.email);
  const openNow = S.ordersForStall(siti.id).filter((o) => S.isOpenStatus(o.status)).map((o) => o.status).sort();
  assert.deepStrictEqual(openNow, ['accepted', 'pending', 'preparing', 'ready'], 'one live order in each step');
  const amirOpen = S.ordersForStudent(Auth.DEMO_ACCOUNT.email).filter((o) => S.isOpenStatus(o.status));
  assert(amirOpen.length >= 2, 'the demo student has open orders to follow');
  const stats = S.vendorStats(siti.id, 30);
  assert(stats.revenue.month > 100, 'the vendor has a month of revenue');
  assert(stats.topItems.length === 5, 'top 5 items');
  assert(stats.daily.filter((n) => n > 0).length >= 25, 'most of the last 30 days have orders');
  console.log('PASS live orders and vendor stats');

  /* ---------- the calendar drives demand ---------- */
  const NOW = new Date(2025, 5, 18, 23, 0, 0).getTime(); // a Wednesday evening
  const accounts = [Auth.DEMO_ACCOUNT].concat(Auth.DEMO_EXTRA_ACCOUNTS).map((a) => ({ name: a.name, email: a.email, role: a.role, status: a.status || 'active' }));
  const built = Demo.build(NOW, {
    locations: window.MAKAN_DATA.locations,
    images: window.MAKAN_DATA.meals.map((m) => m.image),
    accounts,
    mainStudent: Auth.DEMO_ACCOUNT.email,
    includeSiti: true,
    existingEvents: []
  });
  const key = (ts) => {
    const d = new Date(ts);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  };
  const perDay = {};
  built.orders.filter((o) => o.stallId === 'stall-demo-siti').forEach((o) => {
    const k = key(o.createdAt);
    perDay[k] = (perDay[k] || 0) + 1;
  });
  const sums = {};
  for (let i = 1; i <= 29; i++) { // skip today: the live orders change its count
    const d = new Date(NOW);
    const k = key(new Date(d.getFullYear(), d.getMonth(), d.getDate() - i).getTime());
    const type = Demo.dayType(k, built.events);
    sums[type] = sums[type] || { n: 0, days: 0 };
    sums[type].n += perDay[k] || 0;
    sums[type].days += 1;
  }
  const avg = (t) => sums[t].n / sums[t].days;
  assert(sums.Holiday && sums.Break && sums.Exam && sums.Weekday && sums.Weekend, 'all day types appear: ' + Object.keys(sums));
  assert(avg('Holiday') < avg('Weekday') * 0.5, 'a holiday is much quieter than a weekday');
  assert(avg('Break') < avg('Weekday') * 0.5, 'a break is much quieter than a weekday');
  assert(avg('Weekend') < avg('Weekday'), 'weekends are quieter');
  assert(avg('Exam') > avg('Weekday'), 'an exam week is busier than a weekday');
  console.log('PASS orders follow the calendar');

  // The same date always gives the same history.
  const again = Demo.build(NOW, {
    locations: window.MAKAN_DATA.locations, images: window.MAKAN_DATA.meals.map((m) => m.image),
    accounts, mainStudent: Auth.DEMO_ACCOUNT.email, includeSiti: true, existingEvents: []
  });
  assert.deepStrictEqual(again.orders.map((o) => o.id + o.createdAt), built.orders.map((o) => o.id + o.createdAt), 'repeatable');
  console.log('PASS repeatable history');

  /* ---------- calendar entries and feedback ---------- */
  const events = S.listEvents();
  const today = S.dateKey(Date.now());
  assert(events.some((e) => e.endDate < today), 'there are past entries');
  assert(events.some((e) => e.startDate > today), 'there are upcoming entries');
  const fb = S.listFeedback();
  assert(fb.length === 8 && fb.some((f) => f.status === 'open') && fb.some((f) => f.status === 'resolved'), 'open and resolved feedback');
  fb.forEach((f) => assert(S.FEEDBACK_CATEGORIES[f.role].includes(f.category), 'valid category for ' + f.role + ': ' + f.category));
  assert(fb.every((f) => (f.status === 'resolved') === Boolean(f.resolvedAt)), 'resolvedAt matches status');
  console.log('PASS calendar entries and feedback');
})().catch((e) => {
  console.error('FAIL', e);
  process.exit(1);
});
