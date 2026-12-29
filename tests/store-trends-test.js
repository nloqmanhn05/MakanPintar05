// Run: node tests/store-trends-test.js
// Covers the data behind the admin charts: stall status history, computeTrends
// (the Statistics line charts) and the feedback store (the Feedback tab).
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
  // Indirect eval so top-level IIFEs run in global scope.
  (0, eval)(fs.readFileSync(path.join(__dirname, '..', 'src', file), 'utf8'));
}

const DAY = 86400000;

(async () => {
  load('js/core/auth-store.js');
  await window.MakanAuthReady;
  load('js/core/data.js');
  load('js/core/store.js');
  const S = window.MakanStore;
  const Auth = window.MakanAuth;

  /* ---------- stall status history ---------- */

  const demoStall = S.getStallByVendor(Auth.DEMO_VENDOR.email);
  assert(Array.isArray(demoStall.statusHistory) && demoStall.statusHistory.length,
    'seeded stall gets a derived status history');
  assert.strictEqual(S.stallStatusAt(demoStall, demoStall.createdAt - 1), null,
    'a stall has no status before it existed');
  assert.strictEqual(S.stallStatusAt(demoStall, Date.now()), 'approved',
    'current status reads back from the history');
  console.log('PASS stall status history is derived for old stalls');

  // A fresh vendor registers, is rejected, resubmits and is approved.
  const creds = await Auth.createCredentials('password1');
  const users = Auth.loadUsers();
  users.push({ name: 'Ani', email: 'ani@v.my', role: 'Vendor', status: 'active', createdAt: Date.now(), ...creds });
  Auth.saveUsers(users);

  const reg = S.registerStall('ani@v.my', { name: 'Kak Ani', location: window.MAKAN_DATA.locations[0], stallNo: '03' });
  assert(reg.ok, 'stall registered');
  assert(S.rejectStall(reg.stall.id, 'Wrong stall number').ok, 'rejected');
  assert(S.updateStallDetails(reg.stall.id, 'ani@v.my', {
    name: 'Kak Ani', location: window.MAKAN_DATA.locations[0], stallNo: '04'
  }).ok, 'resubmitted');
  assert(S.approveStall(reg.stall.id).ok, 'approved');

  const history = S.getStall(reg.stall.id).statusHistory.map((h) => h.status);
  assert.deepStrictEqual(history, ['pending', 'rejected', 'pending', 'approved'],
    'every status change is recorded in order, got ' + history.join(' > '));
  console.log('PASS every stall status change is recorded');

  /* ---------- feedback ---------- */

  const student = Auth.DEMO_ACCOUNT.email;
  assert(!S.submitFeedback({ fromEmail: student, category: 'Nope', message: 'x y z' }).ok,
    'a category the role cannot pick is rejected');
  assert(!S.submitFeedback({ fromEmail: student, category: 'Pricing', message: 'hi' }).ok,
    'a message under 3 characters is rejected');
  assert(!S.submitFeedback({ fromEmail: 'nobody@x.my', category: 'Pricing', message: 'test' }).ok,
    'an unknown sender is rejected');
  assert(!S.submitFeedback({ fromEmail: student, category: 'Order problem', message: 'test' }).ok,
    'a student cannot use a vendor-only category');

  const fb1 = S.submitFeedback({ fromEmail: student, category: 'Pricing', message: 'Price went up.' });
  const fb2 = S.submitFeedback({ fromEmail: student, category: 'Hygiene', message: 'Tables not wiped.' });
  const fb3 = S.submitFeedback({ fromEmail: Auth.DEMO_VENDOR.email, category: 'App problem', message: 'List not refreshing.' });
  assert(fb1.ok && fb2.ok && fb3.ok, 'valid complaints are stored');

  let stats = S.feedbackStats();
  assert.strictEqual(stats.total, 3);
  assert.strictEqual(stats.open, 3);
  assert.strictEqual(stats.byCategory.Pricing, 1);

  assert(S.setFeedbackStatus(fb1.item.id, 'resolved').ok, 'marked resolved');
  stats = S.feedbackStats();
  assert.strictEqual(stats.open, 2);
  assert.strictEqual(stats.resolved, 1);
  assert(S.getLastAdminAction, 'admin action helper still exported');
  assert(S.setFeedbackStatus(fb1.item.id, 'open').ok, 'reopened');
  assert.strictEqual(S.feedbackStats().open, 3);
  assert(!S.setFeedbackStatus('missing-id', 'resolved').ok, 'unknown id rejected');
  assert.strictEqual(S.listFeedback()[0].id, fb3.item.id, 'newest complaint comes first');
  console.log('PASS feedback validation, counts and status changes');

  /* ---------- computeTrends ---------- */

  const meal = S.listPublicMeals()[0];
  assert(meal, 'demo menu item is public');
  assert(S.createOrder({ studentEmail: student, meal, qty: 2 }).ok, 'order placed');
  const second = S.createOrder({ studentEmail: student, meal, qty: 1 });
  assert(second.ok && S.transitionOrder(second.order.id, 'rejected',
    { type: 'vendor', email: Auth.DEMO_VENDOR.email }, 'Sold out').ok, 'order rejected');

  const t = S.computeTrends(7);
  assert.strictEqual(t.days, 7);
  assert.strictEqual(t.labels.length, 7, 'one label per day');
  assert.strictEqual(t.fullLabels.length, 7);

  ['users', 'stalls', 'orders', 'feedback'].forEach((group) => {
    Object.keys(t[group]).forEach((key) => {
      assert.strictEqual(t[group][key].length, 7, group + '.' + key + ' has 7 points');
      t[group][key].forEach((v) => assert(Number.isInteger(v) && v >= 0,
        group + '.' + key + ' holds whole numbers, got ' + v));
    });
  });
  console.log('PASS computeTrends returns one whole number per day for every series');

  // Users and stalls are cumulative, so the line never falls on its own.
  for (let i = 1; i < 7; i++) {
    assert(t.users.total[i] >= t.users.total[i - 1], 'user totals never drop');
  }
  const today = 6;
  assert.strictEqual(t.users.total[today], Auth.loadUsers().length, 'user line ends at the real total');
  assert.strictEqual(t.users.Admin[today], 1, 'one admin');
  assert.strictEqual(t.users.Vendor[today], 2, 'two vendors');
  assert.strictEqual(t.stalls.approved[today], 2, 'two approved stalls today');
  assert.strictEqual(t.stalls.pending[today], 0, 'nothing pending today');
  console.log('PASS cumulative lines end on the current totals');

  // Orders are counted on the day they were placed.
  assert.strictEqual(t.orders.total[today], 2, 'both orders land on today');
  assert.strictEqual(t.orders.open[today], 1, 'one still open');
  assert.strictEqual(t.orders.rejected[today], 1, 'one rejected');
  assert.strictEqual(t.orders.total.slice(0, 6).reduce((a, b) => a + b, 0), 0, 'earlier days are empty');
  assert.strictEqual(t.feedback.received[today], 3, 'three complaints today');
  console.log('PASS daily order and feedback counts land on the right day');

  // Orders older than the window are left out, and the range is clamped.
  const raw = JSON.parse(localStorage.getItem('mp_orders'));
  raw.push({ ...raw[0], id: 'ord-old', createdAt: Date.now() - 40 * DAY, status: 'collected' });
  localStorage.setItem('mp_orders', JSON.stringify(raw));
  assert.strictEqual(S.computeTrends(7).orders.total.reduce((a, b) => a + b, 0), 2,
    'an order from 40 days ago stays out of the 7-day window');
  assert.strictEqual(S.computeTrends(30).orders.collected.reduce((a, b) => a + b, 0), 0,
    'it is also outside the 30-day window');
  assert.strictEqual(S.computeTrends(1).days, 2, 'range clamps to at least 2 days');
  assert.strictEqual(S.computeTrends(999).days, 30, 'range clamps to at most 30 days');
  assert.strictEqual(S.computeTrends(14).labels.length, 14, '14-day range works');
  console.log('PASS the reporting window is respected and clamped');

  console.log('\nAll trend/feedback checks passed.');
})().catch((e) => {
  console.error('FAILED: ' + e.message);
  process.exit(1);
});
