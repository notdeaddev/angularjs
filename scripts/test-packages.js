#!/usr/bin/env node
'use strict';

// Installs the packed packages in a new project like an application would, and runs that application.

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execSync } = require('child_process');
const esbuild = require('esbuild');
const { chromium } = require('@playwright/test');

const packagesDir = path.resolve(__dirname, '../build/packages');
const names = fs.readdirSync(packagesDir);
const scope = require('../package.json').name.split('/')[0];
const { full } = require('../build/version.json');

// Everything an application gets from require(), with each module of the framework in use
const bundledApp = prefix => `
  const angular = require('${prefix}angular');
  angular.module('app', [
    ${['animate', 'aria', 'cookies', 'message-format', 'messages', 'resource', 'route', 'sanitize', 'touch']
      .map(name => `require('${prefix}angular-${name}')`)
      .join(',')},
    require('${prefix}angular-i18n/fr-fr')
  ]);
  window.modules = angular.module('app').requires.concat(require('${prefix}angular-mocks/ngMock'));`;

const template = `
  <p id="number">{{1234.5 | number}}</p>
  <p id="html" ng-bind-html="'<b onclick=alert(1)>bold</b>'"></p>
  <p id="plural">{{2, plural, one{one} other{many}}}</p>
  <p id="hidden" ng-hide="true">hidden</p>`;

const pages = {
  // The modules by their own names, then with the npm aliases that existing applications use
  scoped: { 'app.js': bundledApp(`${scope}/`) },
  aliased: { 'app.js': bundledApp('') },
  // The minified files in script tags, in the strictest modes: no inline style, no eval, no implicit injection.
  // angular-loader lets the application come before the framework.
  csp: {
    scripts: [
      'angular-loader.min.js',
      'app.js',
      'angular.min.js',
      'angular-sanitize.min.js',
      'angular-message-format.min.js',
      'angular-locale_fr-fr.js'
    ],
    'app.js': "angular.module('app', ['ngSanitize', 'ngMessageFormat', 'ngLocale']);"
  }
};

function install(dir) {
  const run = (command, cwd) => execSync(command, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] });
  const packed = JSON.parse(
    run(`npm pack --json --pack-destination "${dir}" ${names.map(n => `./${n}`).join(' ')}`, packagesDir)
  );
  const dependencies = {};
  for (const { name, filename } of packed) {
    // Both as @scope/name and, like `npm install name@npm:@scope/name`, as name
    dependencies[name] = dependencies[name.split('/')[1]] = `file:${filename}`;
  }
  fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name: 'consumer', private: true, dependencies }));
  run('npm install --offline --no-audit --no-fund', dir);
}

async function run(browser, dir, name, { scripts = ['app.js'], ...files }) {
  const csp = name === 'csp';
  const page = await browser.newPage();
  const problems = [];
  page.on('pageerror', err => problems.push(err.stack));
  page.on('console', msg => ['error', 'warning'].includes(msg.type()) && problems.push(msg.text()));

  if (!csp) {
    const stdin = { contents: files['app.js'], resolveDir: dir };
    const { outputFiles } = await esbuild.build({ stdin, bundle: true, minify: true, write: false });
    files['app.js'] = outputFiles[0].text;
  }
  await page.route('http://app.test/**', route => {
    const file = path.basename(new URL(route.request().url()).pathname);
    if (file === 'favicon.ico') return route.fulfill({ body: '' });
    if (file) {
      const source = /locale/.test(file) ? 'angular-i18n' : file.replace(/(-csp)?(\.min)?\.(js|css)$/, '');
      const body = files[file] || fs.readFileSync(path.join(dir, 'node_modules', source, file), 'utf8');
      return route.fulfill({ body, contentType: file.endsWith('.css') ? 'text/css' : 'text/javascript' });
    }
    route.fulfill({
      contentType: 'text/html',
      headers: csp ? { 'content-security-policy': "default-src 'self'" } : {},
      body: `<!DOCTYPE html><html ng-app="app" ng-strict-di ${csp ? 'ng-csp' : ''}><head>
        ${csp ? '<link rel="stylesheet" href="angular-csp.css">' : ''}</head><body>${template}
        ${scripts.map(script => `<script src="${script}"></script>`).join('')}</body></html>`
    });
  });

  await page.goto('http://app.test/');
  const actual = await page.evaluate(() => ({
    version: window.angular.version.full,
    modules: window.modules,
    number: document.getElementById('number').textContent,
    html: document.getElementById('html').innerHTML,
    plural: document.getElementById('plural').textContent,
    hidden: getComputedStyle(document.getElementById('hidden')).display
  }));
  assert.deepStrictEqual(problems, [], name);
  assert.deepStrictEqual(
    actual,
    {
      version: full,
      modules: csp
        ? undefined
        : 'ngAnimate ngAria ngCookies ngMessageFormat ngMessages ngResource ngRoute ngSanitize ngTouch ngLocale ngMock'.split(
            ' '
          ),
      number: '1\u00a0234,5',
      html: '<b>bold</b>',
      plural: 'many',
      hidden: 'none'
    },
    name
  );
  console.log(`ok ${name}`);
}

async function main() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'angularjs-consumer-'));
  const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN });
  try {
    install(dir);
    await Promise.all(Object.entries(pages).map(([name, page]) => run(browser, dir, name, page)));
  } finally {
    await browser.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
