'use strict';

const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const source = path.join(root, 'index.html');
const dist = path.join(root, 'dist');

if (!fs.existsSync(source)) {
  console.error('Build failed: index.html was not found.');
  process.exit(1);
}

fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(dist, { recursive: true });
fs.copyFileSync(source, path.join(dist, 'index.html'));

// Copy static assets if an assets directory is added in a later version.
const assets = path.join(root, 'assets');
if (fs.existsSync(assets) && fs.statSync(assets).isDirectory()) {
  fs.cpSync(assets, path.join(dist, 'assets'), { recursive: true });
}

fs.writeFileSync(path.join(dist, '.nojekyll'), '', 'utf8');
console.log('InnoVault production build created at dist/.');
