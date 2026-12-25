// Temporary headless test for js/core/auth-store.js (deleted after running).
const fs = require('fs');
const path = require('path');
const assert = require('assert');

function makeStorage() {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
    _map: m
  };
}
global.window = global;
global.localStorage = makeStorage();
global.sessionStorage = makeStorage();

eval(fs.readFileSync(path.join(__dirname, 'js/core/auth-store.js'), 'utf8'));
const A = window.MakanAuth;

(async () => {
  await window.MakanAuthReady;

  // Demo account seeded and hashed
  const demo = A.findUser('amir.hakim@student.upnm.edu.my');
  assert(demo && demo.hash && demo.salt && !demo.password, 'demo seeded hashed');
  assert(await A.verifyPassword(demo, 'campus123'), 'demo password ok');
  assert(!(await A.verifyPassword(demo, 'wrong')), 'demo wrong password rejected');
  console.log('PASS demo account seeded, hashed, verifies');

  // Hash determinism
  const s1 = 'AAAAAAAAAAAAAAAAAAAAAA==';
  const s2 = 'BBBBBBBBBBBBBBBBBBBBBB==';
  assert.strictEqual(await A.hashPassword('pw12345678', s1), await A.hashPassword('pw12345678', s1));
  assert.notStrictEqual(await A.hashPassword('pw12345678', s1), await A.hashPassword('pw12345678', s2));
  console.log('PASS same salt same hash, different salt different hash');

  // Unknown email
  assert.strictEqual(A.findUser('nobody@x.edu'), null);
  console.log('PASS unknown email not found');

  // Legacy plain-text account verifies, then setPassword migrates it
  const users = A.loadUsers();
  users.push({ name: 'Legacy', email: 'legacy@x.edu', role: 'Student', password: 'oldpass11' });
  A.saveUsers(users);
  const legacy = A.findUser('legacy@x.edu');
  assert(await A.verifyPassword(legacy, 'oldpass11'));
  assert(!(await A.verifyPassword(legacy, 'nope')));
  await A.setPassword('legacy@x.edu', 'oldpass11');
  const migrated = A.findUser('legacy@x.edu');
  assert(migrated.hash && !('password' in migrated), 'legacy migrated');
  assert(await A.verifyPassword(migrated, 'oldpass11'));
  console.log('PASS legacy plain password verifies and migrates to hash');

  // Change password: old fails, new works
  await A.setPassword('legacy@x.edu', 'newpass22');
  const changed = A.findUser('legacy@x.edu');
  assert(!(await A.verifyPassword(changed, 'oldpass11')));
  assert(await A.verifyPassword(changed, 'newpass22'));
  assert.strictEqual(await A.setPassword('nobody@x.edu', 'whatever1'), false);
  console.log('PASS setPassword replaces credentials; unknown email returns false');

  // Session forgery rejected and cleared
  localStorage.setItem('mp_user', JSON.stringify({ name: 'x' }));
  assert.strictEqual(A.getValidSessionUser(), null);
  assert.strictEqual(localStorage.getItem('mp_user'), null, 'forged session cleared');
  localStorage.setItem('mp_user', JSON.stringify({ name: 'x', email: 'ghost@x.edu' }));
  assert.strictEqual(A.isValidSession(), false);
  A.saveSession({ name: 'Legacy', email: 'legacy@x.edu', role: 'Student' });
  assert(A.isValidSession());
  console.log('PASS forged sessions rejected, real session accepted');

  // Post-login target
  A.setPostLoginTarget('profile');
  assert.strictEqual(A.consumePostLoginTarget('explore'), 'profile');
  assert.strictEqual(A.consumePostLoginTarget('explore'), 'explore');
  console.log('PASS post-login target consumed once');

  // No plain passwords anywhere
  assert(A.loadUsers().every((u) => !('password' in u)));
  console.log('PASS no plain password in mp_users');
})().catch((e) => { console.error('FAIL', e); process.exit(1); });
