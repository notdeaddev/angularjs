#!/usr/bin/env node
'use strict';

// Publishes build/packages/* to npm: node scripts/publish.js [options of npm publish, e.g. --dry-run]
// It can be run again after a failure: the versions that are already published are skipped.

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const packagesDir = path.resolve(__dirname, '../build/packages');
const options = process.argv.slice(2);
const dryRun = options.includes('--dry-run');

function npm(...args) {
  // One command line, because npm is a .cmd file on Windows. No argument needs quotes.
  const { status, stdout, stderr } = spawnSync(['npm', ...args].join(' '), { shell: true, encoding: 'utf8' });
  return { ok: status === 0, stdout, stderr };
}

function isPublished(id) {
  const { ok, stdout, stderr } = npm('view', id, 'version');
  if (!ok && !stderr.includes('E404')) throw new Error(`Cannot tell whether ${id} is published\n${stderr}`);
  return ok && stdout.trim() !== '';
}

function publish() {
  for (const dir of fs.readdirSync(packagesDir)) {
    const { name, version } = JSON.parse(fs.readFileSync(path.join(packagesDir, dir, 'package.json'), 'utf8'));
    const id = `${name}@${version}`;
    if (version.includes('-') && !dryRun) throw new Error(`${id} is not a release`);
    if (isPublished(id)) {
      console.log(`${id} is already published`);
      continue;
    }

    const { ok, stderr } = npm('publish', `./build/packages/${dir}`, '--access', 'public', ...options);
    if (!ok && stderr.includes('ENEEDAUTH') && !process.env.NPM_TOKEN) {
      console.log(
        '::warning title=Not published to npm::There is no NPM_TOKEN secret, and npm does not know this workflow ' +
          'as a trusted publisher. See RELEASE.md, then run this job again.'
      );
      return;
    }
    if (!ok) throw new Error(`Cannot publish ${id}\n${stderr}`);
    console.log(`${id} ${dryRun ? 'can be' : 'is'} published`);
  }
}

process.chdir(path.resolve(__dirname, '..'));
publish();
