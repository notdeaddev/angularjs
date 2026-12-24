#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const esbuild = require('esbuild');
const pkg = require('../package.json');
const angularFiles = require('../angularFiles');
const extractErrors = require('./extract-errors');

const CODE_NAME = 'undead-resurrection';

const rootDir = path.resolve(__dirname, '..');
const outDir = path.join(rootDir, 'build');
const read = file => fs.readFileSync(path.join(rootDir, file), 'utf8').replaceAll('\r\n', '\n');
const write = (file, content) => fs.writeFileSync(path.join(outDir, file), content);

const { angularModules } = angularFiles;
const bundles = {
  angular: { files: angularFiles.angularSrc, wrapper: 'angular' },
  'angular-loader': { files: angularFiles.angularLoader, wrapper: 'loader' },
  'angular-animate': { files: angularModules.ngAnimate },
  'angular-aria': { files: angularModules.ngAria },
  'angular-cookies': { files: angularModules.ngCookies },
  'angular-message-format': { files: angularModules.ngMessageFormat },
  'angular-messages': { files: angularModules.ngMessages },
  'angular-mocks': { files: angularModules.ngMock },
  'angular-parse-ext': { files: angularModules.ngParseExt },
  'angular-resource': { files: angularModules.ngResource },
  'angular-route': { files: angularModules.ngRoute },
  'angular-sanitize': { files: angularModules.ngSanitize },
  'angular-touch': { files: angularModules.ngTouch }
};

// A build is a release only when HEAD carries the tag of the package version
function getVersion() {
  const git = (...args) => (spawnSync('git', args, { cwd: rootDir, encoding: 'utf8' }).stdout || '').trim();
  const [major, minor, patch] = pkg.version.split('.').map(Number);
  const isSnapshot = !git('tag', '--points-at', 'HEAD').split('\n').includes(`v${pkg.version}`);
  const version = isSnapshot ? `${pkg.version}-snapshot` : pkg.version;
  const full = isSnapshot ? `${version}+sha.${git('rev-parse', '--short', 'HEAD') || 'unknown'}` : version;
  return {
    raw: `v${version}`,
    version,
    full,
    major,
    minor,
    patch,
    isSnapshot,
    codeName: isSnapshot ? 'snapshot' : CODE_NAME
  };
}

function replaceVersionPlaceholders(src, version) {
  return src
    .replace(/(["'])NG_VERSION_FULL\1/g, version.full)
    .replace(/(["'])NG_VERSION_MAJOR\1/g, version.major)
    .replace(/(["'])NG_VERSION_MINOR\1/g, version.minor)
    .replace(/(["'])NG_VERSION_DOT\1/g, version.patch)
    .replace(/(["'])NG_VERSION_CODENAME\1/g, version.codeName);
}

// The files share one closure, so that they need one strict mode directive instead of one each
function concat({ files, wrapper = 'module' }) {
  return [`src/${wrapper}.prefix`, ...files, `src/${wrapper}.suffix`]
    .map(read)
    .join('\n')
    .replace(/^'use strict';\n/gm, '')
    .replace(/^\(function\([^)]*\) \{/m, "$&'use strict';\n");
}

// With `ng-csp` the page must load angular-csp.css itself, because inline styles may be forbidden
function inlineStyles(css) {
  const { code } = esbuild.transformSync(css, { loader: 'css', minify: true, target: 'es5' });
  const literal = JSON.stringify(code.trim());
  return `\n!window.angular.$$csp().noInlineStyle && window.angular.element(document.head).prepend(window.angular.element('<style>').text(${literal}));\n`;
}

async function writeBundle(name, code) {
  const result = await esbuild.transform(code, {
    minify: true,
    target: 'es5',
    legalComments: 'inline',
    sourcemap: true,
    sourcesContent: false,
    sourcefile: `${name}.js`
  });
  write(`${name}.js`, code);
  write(`${name}.min.js`, `${result.code}//# sourceMappingURL=${name}.min.js.map\n`);
  write(`${name}.min.js.map`, result.map);
}

// The url in every error message must lead to a page of the error reference
function checkErrorPages(errors) {
  const missing = Object.entries(errors)
    .flatMap(([namespace, codes]) => Object.keys(codes).map(code => `docs/content/error/${namespace}/${code}.ngdoc`))
    .filter(page => !fs.existsSync(path.join(rootDir, page)));
  if (missing.length) throw new Error(`These errors are not documented, please add:\n  ${missing.join('\n  ')}`);
}

async function main() {
  const version = getVersion();
  const errors = extractErrors();
  checkErrorPages(errors);

  fs.mkdirSync(outDir, { recursive: true });
  write('version.json', JSON.stringify(version, null, 2) + '\n');
  write('errors.json', JSON.stringify({ id: 'ng', generated: new Date().toString(), errors }, null, 2) + '\n');

  const css = read('css/angular.css');
  write('angular-csp.css', `/* Include this file in your html if you are using the CSP mode. */\n\n${css}`);
  fs.cpSync(path.join(rootDir, 'src/ngLocale'), path.join(outDir, 'i18n'), { recursive: true });

  await Promise.all(
    Object.entries(bundles).map(([name, bundle]) => {
      const code = replaceVersionPlaceholders(concat(bundle), version);
      return writeBundle(name, name === 'angular' ? code + inlineStyles(css) : code);
    })
  );
  console.log(`Built AngularJS ${version.full} (${version.codeName}) in ${outDir}`);
}

main().catch(err => {
  console.error(err.message);
  process.exit(1);
});
