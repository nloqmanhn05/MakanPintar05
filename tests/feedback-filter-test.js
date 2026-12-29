// Headless test for js/admin/feedback-filter.js. Run: node tests/feedback-filter-test.js
const fs = require('fs');
const path = require('path');
const assert = require('assert');

global.window = global;
(0, eval)(fs.readFileSync(path.join(__dirname, '../src/js/admin/feedback-filter.js'), 'utf8'));
const F = window.FeedbackFilter;

const mk = (id, role, status, name, email, message) => ({
  id, role, status, fromName: name, fromEmail: email, message
});
const list = [
  mk('1', 'Student', 'open', 'Amir Hakim', 'amir@student.edu', 'The Nasi Lemak rice was cold'),
  mk('2', 'Student', 'resolved', 'Nur Aina', 'aina@student.edu', 'Cost is too high'),
  mk('3', 'Vendor', 'open', 'Siti Aminah', 'vendor@mealwise.my', 'Payment did not arrive'),
  mk('4', 'Vendor', 'resolved', 'Lim Wei', 'lim@stall.my', 'App crashed on RICE order'),
  mk('5', 'Student', 'open', 'Zul', 'zul@student.edu', 'Hygiene problem')
];
const f = (role, status, search) => ({ role, status, search: search || '' });
const ids = (filters) => F.apply(list, filters).map((i) => i.id).join(',');

// Every role / status combination
assert.strictEqual(ids(f('all', 'all')), '1,2,3,4,5');
assert.strictEqual(ids(f('all', 'open')), '1,3,5');
assert.strictEqual(ids(f('all', 'resolved')), '2,4');
assert.strictEqual(ids(f('Student', 'all')), '1,2,5');
assert.strictEqual(ids(f('Student', 'open')), '1,5');
assert.strictEqual(ids(f('Student', 'resolved')), '2');
assert.strictEqual(ids(f('Vendor', 'all')), '3,4');
assert.strictEqual(ids(f('Vendor', 'open')), '3');
assert.strictEqual(ids(f('Vendor', 'resolved')), '4');
console.log('PASS role and status combinations');

// A status that is not 'resolved' counts as open
assert.strictEqual(F.apply([{ role: 'Student', status: undefined, message: 'x' }], f('all', 'open')).length, 1);
console.log('PASS missing status counts as open');

// Search by name, email and message, case-insensitive, trimmed
assert.strictEqual(ids(f('all', 'all', 'siti')), '3');
assert.strictEqual(ids(f('all', 'all', 'LIM@STALL')), '4');
assert.strictEqual(ids(f('all', 'all', 'rice')), '1,4');
assert.strictEqual(ids(f('all', 'all', '  RiCe  ')), '1,4');
assert.strictEqual(ids(f('all', 'open', 'rice')), '1');
assert.strictEqual(ids(f('Vendor', 'all', 'rice')), '4');
assert.strictEqual(ids(f('all', 'all', 'nomatch')), '');
console.log('PASS search by name, email, message');

// Empty and whitespace queries match everything
assert.strictEqual(ids(f('all', 'all', '')), '1,2,3,4,5');
assert.strictEqual(ids(f('all', 'all', '   ')), '1,2,3,4,5');
assert.strictEqual(ids({ role: 'all', status: 'all' }), '1,2,3,4,5');
console.log('PASS empty query');

// Counts match what each chip would show, and add up
const c = F.counts(list, f('all', 'open'));
assert.deepStrictEqual(c.role, { all: 3, Student: 2, Vendor: 1 });
assert.deepStrictEqual(c.status, { open: 3, resolved: 2, all: 5 });
assert.strictEqual(c.role.Student + c.role.Vendor, c.role.all);
assert.strictEqual(c.status.open + c.status.resolved, c.status.all);
const c2 = F.counts(list, f('Vendor', 'resolved', 'rice'));
assert.deepStrictEqual(c2.role, { all: 1, Student: 0, Vendor: 1 });
assert.deepStrictEqual(c2.status, { open: 0, resolved: 1, all: 1 });
for (const role of ['all', 'Student', 'Vendor']) {
  for (const status of ['open', 'resolved', 'all']) {
    const filters = f(role, status, 'rice');
    const cc = F.counts(list, filters);
    assert.strictEqual(cc.role[role], F.apply(list, filters).length, 'role chip ' + role + '/' + status);
    assert.strictEqual(cc.status[status], F.apply(list, filters).length, 'status chip ' + role + '/' + status);
  }
}
console.log('PASS counts add up and match the list');

// isDefault and summary
assert.strictEqual(F.isDefault(f('all', 'open')), true);
assert.strictEqual(F.isDefault(f('all', 'open', '   ')), true);
assert.strictEqual(F.isDefault(f('Vendor', 'open')), false);
assert.strictEqual(F.isDefault(f('all', 'all')), false);
assert.strictEqual(F.isDefault(f('all', 'open', 'x')), false);
assert.strictEqual(F.summary(f('all', 'open')), 'Everyone · Open');
assert.strictEqual(F.summary(f('Vendor', 'resolved')), 'Vendors · Resolved');
assert.strictEqual(F.summary(f('Student', 'all', ' rice ')), 'Students · All · "rice"');
console.log('PASS isDefault and summary');
