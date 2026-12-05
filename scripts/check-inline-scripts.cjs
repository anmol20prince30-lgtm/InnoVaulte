'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const re = /<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi;
let count = 0;
function check(source, filename) {
  if (!source.trim()) return;
  count += 1;
  try { new vm.Script(source, { filename }); }
  catch (error) { console.error(filename + ': ' + error.message); process.exitCode = 1; }
}
let match;
while ((match = re.exec(html)) !== null) {
  if (!/\bsrc\s*=/i.test(match[1] || '')) check(match[2], 'index.html:inline');
}
const jsDir = path.join(root, 'assets', 'js');
if (!fs.existsSync(jsDir)) {
  console.error('Missing assets/js directory.');
  process.exitCode = 1;
} else {
  for (const name of fs.readdirSync(jsDir).filter(name => name.endsWith('.js')).sort()) {
    check(fs.readFileSync(path.join(jsDir, name), 'utf8'), 'assets/js/' + name);
  }
}
if (!count) { console.error('No JavaScript found.'); process.exitCode = 1; }
else if (!process.exitCode) console.log('Syntax validation passed for ' + count + ' JavaScript files/blocks.');
