// Headless test for MakanAuth.updateProfile. Run: node tests/auth-profile-test.js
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

eval(fs.readFileSync(path.join(__dirname, '../src/js/core/auth-store.js'), 'utf8'));
const A = window.MakanAuth;

(async () => {
  await window.MakanAuthReady;
  const email = A.DEMO_VENDOR.email;
  const before = A.findUser(email);

  const ok = A.updateProfile(email, { name: '  Siti   Binti Aminah ' });
  assert(ok.ok && ok.user.name === 'Siti Binti Aminah', 'valid rename trims and collapses spaces');
  const after = A.findUser(email);
  assert.strictEqual(after.name, 'Siti Binti Aminah');
  assert.strictEqual(after.hash, before.hash);
  assert.strictEqual(after.salt, before.salt);
  assert.strictEqual(after.role, before.role);
  assert.strictEqual(after.status, before.status);
  console.log('PASS valid rename, credentials/role/status untouched');

  assert.strictEqual(A.updateProfile(email, { name: 'A' }).ok, false);
  assert.strictEqual(A.updateProfile(email, { name: '   ' }).ok, false);
  console.log('PASS too short rejected');

  assert.strictEqual(A.updateProfile(email, { name: 'x'.repeat(61) }).ok, false);
  assert.strictEqual(A.findUser(email).name, 'Siti Binti Aminah');
  console.log('PASS too long rejected, name unchanged');

  assert.strictEqual(A.updateProfile('nobody@x.edu', { name: 'Someone' }).ok, false);
  console.log('PASS unknown email rejected');

  assert(await A.verifyPassword(A.findUser(email), A.DEMO_VENDOR.password), 'password still works');
  console.log('PASS password still verifies');
})().catch((e) => { console.error('FAIL', e); process.exit(1); });
