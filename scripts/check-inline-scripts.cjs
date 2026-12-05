'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const htmlPath = path.resolve(__dirname, '..', 'index.html');
const html = fs.readFileSync(htmlPath, 'utf8');
const scriptPattern = /<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi;
let checked = 0;
let match;

while ((match = scriptPattern.exec(html)) !== null) {
  const attributes = match[1] || '';
  if (/\bsrc\s*=/i.test(attributes)) continue;

  const typeMatch = attributes.match(/\btype\s*=\s*["']([^"']+)["']/i);
  const type = (typeMatch && typeMatch[1] || '').toLowerCase();
  if (type && !['module', 'text/javascript', 'application/javascript', 'application/ecmascript'].includes(type)) continue;

  const source = match[2].trim();
  if (!source) continue;

  checked += 1;
  try {
    new vm.Script(source, { filename: `index.html:inline-script-${checked}` });
  } catch (error) {
    console.error(`Inline script ${checked} failed syntax validation: ${error.message}`);
    process.exitCode = 1;
  }
}

if (!checked) {
  console.error('No inline JavaScript blocks were found to validate.');
  process.exitCode = 1;
} else if (!process.exitCode) {
  console.log(`Syntax validation passed for ${checked} inline JavaScript block(s).`);
}
