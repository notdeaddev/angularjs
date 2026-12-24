#!/usr/bin/env node
'use strict';

// Checks that angularFiles.js lists all the sources of each module, and only files that exist

const fs = require('fs');
const path = require('path');
const files = require('../angularFiles');

const rootDir = path.resolve(__dirname, '..');
const listed = new Set([...files.angularSrc, ...files.angularLoader, ...Object.values(files.angularModules).flat()]);
const existing = ['ng', ...Object.keys(files.angularModules)].flatMap(module =>
  fs
    .readdirSync(path.join(rootDir, 'src', module), { recursive: true, withFileTypes: true })
    .filter(entry => entry.isFile())
    .map(entry => path.relative(rootDir, path.join(entry.parentPath, entry.name)).replaceAll('\\', '/'))
);

const problems = [
  ...[...listed].filter(file => !fs.existsSync(path.join(rootDir, file))).map(file => `${file} does not exist`),
  ...existing.filter(file => !listed.has(file)).map(file => `${file} is not used by any module`)
];
if (problems.length) {
  console.error(`angularFiles.js:\n  ${problems.join('\n  ')}`);
  process.exit(1);
}
