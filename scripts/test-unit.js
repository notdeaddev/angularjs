#!/usr/bin/env node
'use strict';

// Runs one browser suite: node scripts/test-unit.js <suite> [filter]
//   TEST_BROWSER=firefox   use Firefox instead of Chromium
//   CHROME_BIN=<path>     use that Chrome instead of the one Playwright installs
//   --serve                only serve the suite, to debug it in a browser of your choice

const fs = require('fs');
const path = require('path');
const playwright = require('@playwright/test');
const { runSpecs, startServer } = require('jasmine-browser-runner');
const files = require('../angularFiles');

const rootDir = path.resolve(__dirname, '..');

const everything = [...files.angularSrc, ...files.angularSrcModules, ...files.angularTest, '!src/angular.bind.js'];
const withJquery = name => [
  `node_modules/${name}/dist/jquery.js`,
  'test/jquery_alias.js',
  ...everything,
  '!test/jquery_remove.js'
];

const moduleHelpers = [
  'test/modules/no_bootstrap.js',
  'test/helpers/matchers.js',
  'test/helpers/privateMocks.js',
  'test/helpers/support.js',
  'test/helpers/testabilityPatch.js'
];
const isolated = (name, ...deps) => [...deps, ...files.angularModules[name], `test/${name}/**/*.js`];

const suites = {
  jqlite: ['node_modules/jquery/dist/jquery.js', 'test/jquery_remove.js', ...everything, '!test/jquery_alias.js'],
  jquery: withJquery('jquery'),
  'jquery-4': withJquery('jquery-4'),
  'jquery-2.2': withJquery('jquery-2.2'),
  'jquery-2.1': withJquery('jquery-2.1'),
  modules: [
    'build/angular.js',
    'build/angular-mocks.js',
    ...moduleHelpers,
    ...isolated('ngAria'),
    ...isolated('ngCookies'),
    ...isolated('ngMessageFormat'),
    ...isolated('ngMessages', 'build/angular-animate.js'),
    ...isolated('ngResource'),
    ...isolated('ngRoute', 'build/angular-animate.js'),
    ...isolated('ngSanitize'),
    ...isolated('ngTouch')
  ],
  'modules-ngAnimate': ['build/angular.js', 'build/angular-mocks.js', ...moduleHelpers, ...isolated('ngAnimate')],
  // ngMock is tested from its sources, so it does not load the built angular-mocks.js
  'modules-ngMock': [
    'build/angular.js',
    'src/ngMock/*.js',
    ...moduleHelpers,
    'src/routeToRegExp.js',
    'build/angular-animate.js',
    'test/ngMock/**/*.js'
  ],
  docs: ['build/angular.js', 'build/angular-mocks.js', 'docs/app/src/**/*.js', 'docs/app/test/**/*Spec.js']
};

// Sorted within each pattern, so that every platform loads the scripts in the same order.
function expand(patterns) {
  const excluded = patterns.filter(p => p.startsWith('!')).map(p => p.slice(1));
  const found = new Set();
  for (const pattern of patterns.filter(p => !p.startsWith('!'))) {
    const matches = fs.globSync(pattern, { cwd: rootDir }).map(f => f.replaceAll('\\', '/'));
    if (!matches.length) throw new Error(`${pattern} matches no file`);
    matches.sort().forEach(f => found.add(f));
  }
  return [...found].filter(f => !excluded.includes(f));
}

// jasmine-browser-runner needs three WebDriver methods. Playwright provides them for both browsers
// without the separate chromedriver/geckodriver downloads, and the e2e tests use it already.
async function launch(browserName) {
  const browser = await playwright[browserName].launch(
    browserName === 'chromium' ? { executablePath: process.env.CHROME_BIN } : {}
  );
  const page = await browser.newPage();
  page.on('console', message => console.log(`[${message.type()}] ${message.text()}`));
  return {
    get: url => page.goto(url, { timeout: 120000 }), // hundreds of scripts, on a busy machine
    executeScript: body => page.evaluate(`(() => {${body}})()`),
    close: () => browser.close()
  };
}

async function main() {
  const args = process.argv.slice(2);
  const serveOnly = args.includes('--serve');
  const [suite, filter] = args.filter(arg => arg !== '--serve');
  if (!suites[suite]) throw new Error(`Usage: test-unit.js <${Object.keys(suites).join('|')}> [filter]`);

  const options = {
    projectBaseDir: rootDir,
    srcDir: '.',
    srcFiles: expand(suites[suite]),
    specDir: '.',
    env: { random: false, forbidDuplicateNames: false }
  };
  if (serveOnly) return startServer(options);

  const driver = await launch(process.env.TEST_BROWSER || 'chromium');
  const result = await runSpecs({ ...options, filter }, { buildWebdriver: () => driver });
  if (result.overallStatus === 'incomplete') console.error(`Incomplete: ${result.incompleteReason}`);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
