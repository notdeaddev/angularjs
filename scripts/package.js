#!/usr/bin/env node
'use strict';

// Turns build/ into one npm package per module: build/packages/<name>

const fs = require('fs');
const path = require('path');
const root = require('../package.json');

const rootDir = path.resolve(__dirname, '..');
const buildDir = path.join(rootDir, 'build');
const packagesDir = path.join(buildDir, 'packages');
const scope = root.name.split('/')[0];
const { version, isSnapshot } = JSON.parse(fs.readFileSync(path.join(buildDir, 'version.json'), 'utf8'));

// `module` is what require() returns, to be listed in the dependencies of a module
const packages = {
  angular: { description: 'HTML enhanced for web apps', docs: 'api' },
  'angular-animate': { module: 'ngAnimate', description: 'AngularJS module for animations' },
  'angular-aria': { module: 'ngAria', description: 'AngularJS module for making accessibility easy' },
  'angular-cookies': { module: 'ngCookies', description: 'AngularJS module for cookies' },
  'angular-i18n': { description: 'AngularJS locales for internationalization', docs: 'guide/i18n' },
  'angular-loader': {
    description: 'AngularJS module for asynchronously loading modules',
    docs: 'guide/bootstrap',
    main: 'angular-loader.js'
  },
  'angular-message-format': {
    module: 'ngMessageFormat',
    description: 'AngularJS module for plural and gender MessageFormat interpolations'
  },
  'angular-messages': {
    module: 'ngMessages',
    description: 'AngularJS module that provides enhanced support for displaying messages within templates'
  },
  'angular-mocks': {
    description: 'AngularJS mocks for testing',
    docs: 'guide/unit-testing',
    main: 'angular-mocks.js',
    entries: ['ngMock', 'ngMockE2E', 'ngAnimateMock']
  },
  'angular-resource': {
    module: 'ngResource',
    description: 'AngularJS module for interacting with RESTful server-side data sources'
  },
  'angular-route': { module: 'ngRoute', description: 'AngularJS router module' },
  'angular-sanitize': { module: 'ngSanitize', description: 'AngularJS module for sanitizing HTML' },
  'angular-touch': { module: 'ngTouch', description: 'AngularJS module for touch events' }
};

function usage(name, { module, entries }) {
  if (name === 'angular') return "const angular = require('angular');";
  if (name === 'angular-i18n') return "angular.module('myApp', [require('angular-i18n/fr-fr')]);";
  if (name === 'angular-loader') return '<script src="/node_modules/angular-loader/angular-loader.js"></script>';
  if (entries) return entries.map(entry => `require('${name}/${entry}');`).join('\n');
  return `angular.module('myApp', [require('${name}')]); // '${module}'`;
}

function readme(name, info) {
  return `# ${scope}/${name}

${info.description}.

This package is part of [AngularJS, not dead](${root.homepage}), an independent community fork that keeps
AngularJS 1.x maintained. It is a drop-in replacement for \`${name}\`, and is not affiliated with Google.

## Install

Under its original name, so that the code of an existing application does not change:

\`\`\`shell
npm install ${name}@npm:${scope}/${name}
\`\`\`

\`\`\`${name === 'angular-loader' ? 'html' : 'js'}
${usage(name, info)}
\`\`\`

Or under its own name, with \`npm install ${scope}/${name}\`.

## Documentation

${root.homepage}${info.docs || `api/${info.module}`}
`;
}

function createPackage(name, info) {
  const dir = path.join(packagesDir, name);
  const write = (file, content) => fs.writeFileSync(path.join(dir, file), content);
  const reexport = (file, value) => `require('./${file}');\nmodule.exports = ${value};\n`;
  fs.mkdirSync(dir, { recursive: true });

  let main = info.main;
  if (name === 'angular-i18n') {
    fs.readdirSync(path.join(buildDir, 'i18n')).forEach(file => {
      fs.copyFileSync(path.join(buildDir, 'i18n', file), path.join(dir, file));
      write(file.replace('angular-locale_', ''), reexport(path.basename(file, '.js'), "'ngLocale'"));
    });
  } else {
    [`${name}.js`, `${name}.min.js`, `${name}.min.js.map`].forEach(file =>
      fs.copyFileSync(path.join(buildDir, file), path.join(dir, file))
    );
    if (!main) {
      main = 'index.js';
      write(main, reexport(name, info.module ? `'${info.module}'` : 'angular'));
    }
  }
  if (name === 'angular') fs.copyFileSync(path.join(buildDir, 'angular-csp.css'), path.join(dir, 'angular-csp.css'));
  (info.entries || []).forEach(entry => write(`${entry}.js`, reexport(name, `'${entry}'`)));

  fs.copyFileSync(path.join(rootDir, 'LICENSE'), path.join(dir, 'LICENSE.md'));
  write('README.md', readme(name, info));
  write(
    'package.json',
    JSON.stringify(
      {
        name: `${scope}/${name}`,
        version,
        description: info.description,
        main,
        repository: root.repository,
        keywords: ['angular', 'angularjs', 'framework', 'browser', 'client-side'],
        license: root.license,
        bugs: root.bugs,
        homepage: root.homepage
      },
      null,
      2
    ) + '\n'
  );
}

fs.rmSync(packagesDir, { recursive: true, force: true });
Object.entries(packages).forEach(([name, info]) => createPackage(name, info));
console.log(
  `Created ${Object.keys(packages).length} packages, version ${version}${isSnapshot ? ' (not a release)' : ''}`
);
