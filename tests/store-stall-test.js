// Headless test for stall fields, statsForStall and admin last action.
// Run: node tests/store-stall-test.js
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
  (0, eval)(fs.readFileSync(path.join(__dirname, '..', file), 'utf8'));
}

(async () => {
  load('js/core/auth-store.js');
  await window.MakanAuthReady;
  load('js/core/data.js');
  load('js/core/store.js');
  const S = window.MakanStore;
  const vendor = window.MakanAuth.DEMO_VENDOR.email;
  const demoStall = S.getStallByVendor(vendor);
  assert(demoStall, 'demo stall seeded');

  // Old stall without the new fields still updates and keeps them untouched.
  const base = {
    name: demoStall.name,
    location: demoStall.location,
    stallNo: demoStall.stallNo,
    description: demoStall.description
  };
  const keep = S.updateStallDetails(demoStall.id, vendor, { ...base, name: 'Warung Siti 2' });
  assert(keep.ok && keep.stall.name === 'Warung Siti 2');
  assert.strictEqual(keep.stall.cuisine, undefined);
  console.log('PASS old stall without new fields still saves');

  // New fields saved and trimmed.
  const full = S.updateStallDetails(demoStall.id, vendor, {
    ...base, cuisine: '  Malay  ', openingHours: '8am - 4pm', phone: '012-345 6789'
  });
  assert(full.ok);
  assert.strictEqual(full.stall.cuisine, 'Malay');
  assert.strictEqual(full.stall.openingHours, '8am - 4pm');
  assert.strictEqual(full.stall.phone, '012-345 6789');
  assert.strictEqual(full.stall.status, 'approved', 'approved stays approved');
  // Omitted optional fields are preserved.
  const again = S.updateStallDetails(demoStall.id, vendor, base);
  assert.strictEqual(again.stall.cuisine, 'Malay');
  console.log('PASS new fields saved, trimmed, preserved when omitted');

  // Validation limits.
  assert.strictEqual(S.updateStallDetails(demoStall.id, vendor, { ...base, cuisine: 'x'.repeat(31) }).ok, false);
  assert.strictEqual(S.updateStallDetails(demoStall.id, vendor, { ...base, openingHours: 'x'.repeat(41) }).ok, false);
  assert.strictEqual(S.updateStallDetails(demoStall.id, vendor, { ...base, phone: 'call me' }).ok, false);
  assert.strictEqual(S.updateStallDetails(demoStall.id, vendor, { ...base, phone: '1'.repeat(21) }).ok, false);
  assert.strictEqual(S.updateStallDetails(demoStall.id, vendor, { ...base, phone: '' }).ok, true);
  console.log('PASS validation limits');

  // Stats: today vs yesterday, open vs collected vs cancelled.
  const now = Date.now();
  const yesterday = now - 36 * 3600 * 1000;
  const mk = (id, status, total, createdAt, stallId) => ({
    id, stallId: stallId || demoStall.id, stall: 'x', source: 'vendor', status, total, qty: 1,
    dish: 'd', token: 'M10', createdAt
  });
  localStorage.setItem('mp_orders', JSON.stringify([
    mk('o1', 'pending', 5, now),
    mk('o2', 'collected', 4.5, now),
    mk('o3', 'collected', 1.8, now),
    mk('o4', 'cancelled', 9, now),
    mk('o5', 'collected', 100, yesterday),
    mk('o6', 'pending', 7, yesterday),
    mk('o7', 'collected', 50, now, 'other-stall')
  ]));
  const st = S.statsForStall(demoStall.id);
  assert.strictEqual(st.today, 4, 'today count');
  assert.strictEqual(st.collected, 2, 'collected today');
  assert.strictEqual(st.revenue, 6.3, 'revenue collected today only');
  assert.strictEqual(st.open, 2, 'open counts all days (o1, o6)');
  assert.deepStrictEqual(S.statsForStall('nope'), { today: 0, open: 0, collected: 0, revenue: 0 });
  console.log('PASS statsForStall');

  // Admin last action.
  assert.strictEqual(S.getLastAdminAction('admin@makanpintar.my'), null);
  S.recordAdminAction('Admin@MakanPintar.my', 'Approved stall: A');
  const a1 = S.getLastAdminAction('admin@makanpintar.my');
  assert(a1 && a1.text === 'Approved stall: A' && typeof a1.at === 'number');
  S.recordAdminAction('admin@makanpintar.my', 'Rejected stall: B');
  assert.strictEqual(S.getLastAdminAction('admin@makanpintar.my').text, 'Rejected stall: B');
  assert.strictEqual(S.getLastAdminAction('other@x.my'), null);
  assert.strictEqual(S.recordAdminAction('admin@makanpintar.my', '   '), null);
  assert(S.KEYS.includes('mp_admin_last_action'));
  console.log('PASS admin last action');
})().catch((e) => { console.error('FAIL', e); process.exit(1); });
