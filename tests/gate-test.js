// Run: node tests/gate-test.js
// Covers the sign-in gate (js/core/gate.js), the onboarding slide maths
// (js/pages/welcome.js) and checks that the guest and preview code is gone.
const fs = require('fs');
const path = require('path');
const assert = require('assert');

global.window = global;
const root = path.join(__dirname, '..', 'src');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
(0, eval)(read('js/core/gate.js'));
(0, eval)(read('js/pages/welcome.js')); // no MakanApp here, so only the pure helper loads

const G = window.MakanGate;
const student = { name: 'Amir', email: 'a@x.my', role: 'Student' };

/* ---------- signed out ---------- */
['welcome', 'signin', 'signup', 'forgot-password'].forEach((v) => {
  assert.deepStrictEqual(G.resolveView(v, null), { view: v, saveTarget: null }, v + ' is public');
});
['explore', 'stalls', 'swap', 'orders', 'order', 'profile'].forEach((v) => {
  assert.deepStrictEqual(G.resolveView(v, null), { view: 'welcome', saveTarget: v }, v + ' goes to onboarding');
});
assert.deepStrictEqual(G.resolveView('reset-password', null), { view: 'welcome', saveTarget: null },
  'change password has nothing to return to');
assert.deepStrictEqual(G.resolveView('', null), { view: 'welcome', saveTarget: null }, 'no view goes to onboarding');
console.log('PASS signed-out visitors only reach onboarding and sign-in');

/* ---------- signed in ---------- */
['explore', 'stalls', 'swap', 'orders', 'order', 'profile', 'reset-password', 'welcome', 'signin'].forEach((v) => {
  assert.deepStrictEqual(G.resolveView(v, student), { view: v, saveTarget: null }, v + ' opens for a student');
});
console.log('PASS signed-in students reach every view');

/* ---------- onboarding slides ---------- */
const idx = window.MakanOnboarding.slideIndex;
assert.strictEqual(idx(0, 300, 3), 0);
assert.strictEqual(idx(140, 300, 3), 0, 'less than half a slide stays');
assert.strictEqual(idx(160, 300, 3), 1, 'more than half a slide moves on');
assert.strictEqual(idx(600, 300, 3), 2);
assert.strictEqual(idx(5000, 300, 3), 2, 'clamped to the last slide');
assert.strictEqual(idx(-20, 300, 3), 0, 'clamped to the first slide');
assert.strictEqual(idx(100, 0, 3), 0, 'zero width is safe');
// Endless loop with 5 slides: positions 0..4 are the slides, 5 is the copy of slide 1.
const next = window.MakanOnboarding.nextPosition;
const dot = window.MakanOnboarding.dotFor;
let p = 0;
const seen = [];
for (let i = 0; i < 12; i++) {
  const before = p;
  p = next(p, 5);
  assert(p > before || before === 5, 'always moves forward (from ' + before + ' to ' + p + ')');
  seen.push(dot(p, 5) + 1);
  if (p === 5) p = 0; // the page jumps from the copy to the real slide 1 without animation
}
assert.deepStrictEqual(seen, [2, 3, 4, 5, 1, 2, 3, 4, 5, 1, 2, 3], 'order is 1, 2, 3, 4, 5, 1, ...');
assert.strictEqual(dot(5, 5), 0, 'the copy lights dot 1');
assert.strictEqual(next(5, 5), 1, 'from an unwrapped copy it still goes forward to slide 2');
assert.strictEqual(next(0, 0), 0, 'no slides is safe');
assert.strictEqual(idx(1500, 300, 6), 5, 'the copy is a valid position');
assert(window.MakanOnboarding.AUTO_MS >= 3000, 'slides stay long enough to read');
console.log('PASS onboarding slide index and auto-advance');

/* ---------- onboarding markup ---------- */
const html = read('index.html');
const welcome = html.slice(html.indexOf('id="view-welcome"'), html.indexOf('SHARED BOTTOM NAVIGATION'));
assert(!welcome.includes('auth-brand'), 'onboarding has no brand logo block');
assert(welcome.includes('onboard-card'), 'onboarding card fills the screen');
assert(html.includes('auth-brand'), 'the sign-in screen keeps its brand block');
assert.strictEqual((welcome.match(/class="onboard-slide"/g) || []).length, 5, 'five slides');
assert.strictEqual((welcome.match(/class="onboard-dot[ "]/g) || []).length, 5, 'one dot per slide');
const signin = html.slice(html.indexOf('id="view-signin"'), html.indexOf('id="view-signup"'));
const signup = html.slice(html.indexOf('id="view-signup"'), html.indexOf('id="view-reset-password"'));
assert(signin.includes('data-nav="welcome"'), 'Sign in has a back button to onboarding');
assert(signup.includes('data-nav="welcome"'), 'Create account has a back button to onboarding');
['signin.html', 'signup.html'].forEach((f) => {
  assert(read(f).includes('href="index.html#welcome"'), f + ' has a back link to onboarding');
});
console.log('PASS onboarding markup');

/* ---------- no guest or preview code left ---------- */
const files = ['index.html', 'js/core/app.js', 'js/pages/order.js', 'js/pages/explore.js', 'js/pages/welcome.js', 'css/order.css'];
const banned = ['Sign in to order', 'Students only', 'student accounts', 'openFeatureTeaser', 'order-readonly',
  'isReadOnly', 'Just browse', 'btn-welcome-browse', 'mp_welcome_seen', 'data-teaser-auth', 'updateNavVisibility'];
files.forEach((f) => {
  const text = read(f);
  banned.forEach((s) => assert(!text.includes(s), f + ' still contains "' + s + '"'));
});
['js/core/shell.js'].forEach((f) => {
  const text = read(f);
  assert(text.includes("replace('index.html#welcome')"), 'console guard sends signed-out visitors to onboarding');
  assert(text.includes("href = 'index.html#welcome'"), 'console logout ends on onboarding');
});
console.log('PASS guest and preview code removed');
