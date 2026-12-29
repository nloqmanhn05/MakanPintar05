// Run: npm test
// Runs every *-test.js file in this folder in its own Node process, then prints a summary.
// Exits with 1 if any file fails.
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const files = fs.readdirSync(__dirname).filter((f) => f.endsWith('-test.js')).sort();
const failed = [];

files.forEach((file) => {
  console.log('\n== ' + file);
  const res = spawnSync(process.execPath, [path.join(__dirname, file)], { stdio: 'inherit' });
  if (res.status !== 0) failed.push(file);
});

console.log('\n' + (files.length - failed.length) + ' of ' + files.length + ' test files passed.');
if (failed.length) {
  console.log('Failed: ' + failed.join(', '));
  process.exit(1);
}
