#!/usr/bin/env node
'use strict';

/**
 * Build the whole web site into `build/docs`. Run `npm run build` first: the site documents, runs and serves the files
 * in `build`.
 *
 * GitHub Pages serves `foo.html` for `/foo`, and `foo/index.html` for `/foo/`. This is why each page of the docs is
 * written as two real HTML files, which can be read without JavaScript. Then the docs app (`docs/app/src`) takes over.
 */

const fs = require('fs/promises');
const path = require('path');
const { createHash } = require('crypto');
const vm = require('vm');
const esbuild = require('esbuild');
const Dgeni = require('dgeni');
const pkg = require('../package.json');

const rootDir = path.resolve(__dirname, '..');
const buildDir = path.join(rootDir, 'build');
const appDir = path.join(rootDir, 'docs', 'app');
const templatesDir = path.join(rootDir, 'docs', 'config', 'templates', 'site');
const outputDir = path.join(buildDir, 'docs');

const SITE_URL = 'https://angularjs.notdead.dev/';
const REPO_URL = pkg.repository.url.replace(/^git\+/, '').replace(/\.git$/, '');
const NPM_SCOPE = pkg.name.split('/')[0];

const read = (...segments) => fs.readFile(path.join(...segments), 'utf8');

async function write(file, content) {
  const target = path.join(outputDir, file);
  await fs.mkdir(path.dirname(target), { recursive: true });
  await fs.writeFile(target, content);
}

const copy = (source, target) => fs.cp(source, path.join(outputDir, target), { recursive: true });

function escapeHtml(text) {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function unescapeHtml(html) {
  const names = { lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', amp: '&' };
  return html
    .replace(/&#(\d+);/g, (match, code) => String.fromCodePoint(code))
    .replace(/&(lt|gt|quot|apos|nbsp|amp);/g, (match, name) => names[name]);
}

// Replace each `%NAME%` in the template. The values are inserted as they are.
function render(template, values) {
  return template.replace(/%([A-Z_]+(?::\w+)?)%/g, (match, name) => {
    if (!(name in values)) throw new Error('Unknown placeholder in template: ' + match);
    return values[name];
  });
}

// Copy the AngularJS files to the root of the site, and to a folder for this version.
// Return the list of files with their size and integrity hash.
async function copyLibrary(version) {
  const names = (await fs.readdir(buildDir)).filter(name => /^angular.*\.(js|css|map)$/.test(name)).sort();

  await copy(path.join(rootDir, 'src', 'ngLocale'), path.join(version, 'i18n'));

  return Promise.all(
    names.map(async name => {
      const content = await fs.readFile(path.join(buildDir, name));
      await Promise.all([write(name, content), write(path.join(version, name), content)]);
      const integrity = 'sha384-' + createHash('sha384').update(content).digest('base64');
      return { name, integrity, size: content.length };
    })
  );
}

async function copyAssets() {
  const jqueryDir = path.dirname(require.resolve('jquery/package.json'));
  const jqueryVersion = require('jquery/package.json').version;
  const css = await esbuild.transform(await read(appDir, 'assets/css/docs.css'), { loader: 'css', minify: true });

  await Promise.all([
    write('css/docs.css', css.code),
    copy(path.join(appDir, 'assets/favicon.ico'), 'favicon.ico'),
    copy(path.join(appDir, 'assets/robots.txt'), 'robots.txt'),
    copy(path.join(rootDir, 'docs/img'), 'img'),
    // Used by the "jquery" version of the examples
    copy(path.join(jqueryDir, 'dist/jquery.js'), `components/jquery-${jqueryVersion}/jquery.js`)
  ]);
}

async function readLandingExample(name, wrapper, hasScript) {
  const html = (await read(appDir, 'landing', name + '.html')).trim();
  const js = hasScript ? await read(appDir, 'landing', name + '.js') : '';
  // The first line is for ESLint
  const files = { 'index.html': render(wrapper, { HTML: html.replace(/\n/g, '\n' + /( *)%HTML%/.exec(wrapper)[1]) }) };
  if (js) files[name + '.js'] = js.replace(/^.*\n/, '');

  const code = Object.entries(files)
    .map(([file, content]) => {
      const lang = path.extname(file).slice(1);
      return `<p class="demo-file">${file}</p><pre><code class="lang-${lang}">${escapeHtml(content.trim())}</code></pre>`;
    })
    .join('');

  return {
    js,
    html: `<div class="demo"><div>${code}</div><div class="demo-live ng-cloak" role="group" aria-label="Result">${html}</div></div>`
  };
}

async function buildApps(landingExamples) {
  const prettifyDir = path.dirname(require.resolve('google-code-prettify/package.json'));
  const sources = (await fs.readdir(path.join(appDir, 'src'))).sort();
  const docsApp = await Promise.all([
    read(prettifyDir, 'src/prettify.js'),
    read(prettifyDir, 'src/lang-css.js'),
    read(outputDir, 'js/docs-data.js'),
    ...sources.map(name => read(appDir, 'src', name))
  ]);
  const landing = [
    ...docsApp,
    ...landingExamples.map(example => example.js),
    "angular.module('landing', ['docsApp', 'todoApp', 'ratingApp']);"
  ];

  await Promise.all(
    Object.entries({ docsApp, landing }).map(async ([name, scripts]) => {
      const result = await esbuild.transform(scripts.join('\n;'), { minify: true });
      await write(`js/${name}.min.js`, result.code);
    })
  );
}

// The docs app and this script need the same data: get it from the generated AngularJS module
async function readDocsData() {
  const data = {};
  const module = {
    value(name, value) {
      data[name] = value;
      return module;
    }
  };
  vm.runInNewContext(await read(outputDir, 'js/docs-data.js'), { angular: { module: () => module } });
  return data;
}

function getDescription(content, fallback) {
  const start = Math.max(0, content.indexOf('api-profile-description'));
  const [, paragraph = ''] = /^(?:(?!<table)[^])*?<p>([^]*?)<\/p>/.exec(content.slice(start)) || [];
  const text = unescapeHtml(paragraph.replace(/<[^>]*>/g, ''))
    .replace(/\s+/g, ' ')
    .trim();
  return (text.length > 160 ? text.slice(0, 157).replace(/\s+\S*$/, '') + '...' : text) || fallback;
}

function getMeta(title, description, url) {
  title = escapeHtml(title);
  description = escapeHtml(description);
  return `<meta name="description" content="${description}">
    <link rel="canonical" href="${url}">
    <meta property="og:site_name" content="AngularJS">
    <meta property="og:type" content="website">
    <meta property="og:title" content="${title}">
    <meta property="og:description" content="${description}">
    <meta property="og:url" content="${url}">`;
}

function getFilesTable(files, version) {
  const rows = files
    .filter(file => !file.name.endsWith('.map'))
    .map(
      file =>
        `<tr><td><a href="${version}/${file.name}">${file.name}</a></td>` +
        `<td>${Math.ceil(file.size / 1024)} KB</td><td><samp>${file.integrity}</samp></td></tr>`
    );
  return `<h2 id="hashes">Files and hashes of version ${version}</h2>
<p>Each file is available at <code>${SITE_URL}${version}/</code>, and also at <code>${SITE_URL}</code>. This site only keeps
the current version: in production, serve a copy of the files from your own domain, or use a CDN that keeps all the
versions. Add the hash as the <code>integrity</code> attribute, along with <code>crossorigin="anonymous"</code>.</p>
<table><tr><th>File</th><th>Size</th><th>Integrity</th></tr>${rows.join('')}</table>`;
}

async function buildPages(versionInfo, files, landingExamples) {
  const [shell, docsTemplate, landingTemplate, notFoundTemplate, { NG_PAGES, NG_NAVIGATION }] = await Promise.all([
    read(templatesDir, 'shell.html'),
    read(templatesDir, 'docs.html'),
    read(templatesDir, 'landing.html'),
    read(templatesDir, '404.html'),
    readDocsData()
  ]);
  const version = versionInfo.version;
  const common = {
    VERSION: `${versionInfo.full} ${versionInfo.codeName}`,
    REPO: REPO_URL,
    SCOPE: NPM_SCOPE
  };
  const renderCommon = (template, values) => render(template, Object.assign({}, common, values));
  const paths = Object.keys(NG_PAGES);

  async function buildDocsPage(pagePath) {
    const page = NG_PAGES[pagePath];
    const partial = `partials/${pagePath}.html`;
    let content = await read(outputDir, partial);

    if (pagePath === 'misc/downloading') {
      content += getFilesTable(files, version);
      await write(partial, content);
    }

    const title = `${page.name} - ${NG_NAVIGATION[page.area].name} - AngularJS`;
    const url = encodeURI(pagePath);
    const breadcrumb = pagePath.split('/').map((part, i, parts) => {
      const parentPath = parts.slice(0, i + 1).join('/');
      return `<li><a href="${encodeURI(parentPath)}">${escapeHtml((NG_PAGES[parentPath] || { name: part }).name)}</a></li>`;
    });
    const main = render(docsTemplate, {
      BREADCRUMB: breadcrumb.join(''),
      CONTENT: content
        // These would be relative to `<base>`
        .replace(/(<a [^>]*href=")#/g, (match, start) => `${start}${url}#`)
        .replace(/(ng-bind="version">)(?=<)/g, (match, start) => start + common.VERSION)
    });
    const renderAt = depth =>
      renderCommon(shell, {
        APP: 'docsApp',
        BASE: '../'.repeat(depth) || './',
        TITLE: escapeHtml(title),
        META: getMeta(title, getDescription(content, title), SITE_URL + url),
        PATH: url,
        MAIN: main
      });

    const depth = pagePath.split('/').length - 1;
    await write(`${pagePath}.html`, renderAt(depth));
    await write(`${pagePath}/index.html`, renderAt(depth + 1));
  }

  async function buildLandingPage() {
    const title = 'AngularJS - The JavaScript framework you write in HTML';
    const description =
      'AngularJS, maintained by an independent community: downloads, live examples, tutorial, developer guide, API ' +
      'and error reference.';
    const { integrity } = files.find(file => file.name === 'angular.min.js');
    // A CDN that keeps all the versions, except for the snapshots, which are not on npm
    const filesUrl = versionInfo.isSnapshot
      ? `${SITE_URL}${version}`
      : `https://cdn.jsdelivr.net/npm/${NPM_SCOPE}/angular@${version}`;
    const scriptTag = `<script src="${filesUrl}/angular.min.js"
  integrity="${integrity}"
  crossorigin="anonymous"></script>`;

    await write(
      'index.html',
      renderCommon(shell, {
        APP: 'landing',
        BASE: './',
        TITLE: title,
        META: getMeta(title, description, SITE_URL),
        PATH: './',
        MAIN: renderCommon(landingTemplate, {
          VERSION: version,
          SCRIPT_TAG: escapeHtml(scriptTag),
          'EXAMPLE:hello': landingExamples[0].html,
          'EXAMPLE:todo': landingExamples[1].html,
          'EXAMPLE:component': landingExamples[2].html,
          'EXAMPLE:form': landingExamples[3].html
        })
      })
    );
  }

  const buildNotFoundPage = () =>
    write(
      '404.html',
      renderCommon(shell, {
        APP: 'docsApp',
        BASE: '/',
        TITLE: 'Page not found - AngularJS',
        META: '<meta name="robots" content="noindex">',
        PATH: '',
        MAIN: render(docsTemplate, { BREADCRUMB: '', CONTENT: notFoundTemplate })
      })
    );

  const buildSitemap = () =>
    write(
      'sitemap.xml',
      `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${['', ...paths].map(url => `  <url><loc>${SITE_URL}${encodeURI(url)}</loc></url>`).join('\n')}
</urlset>
`
    );

  await Promise.all([...paths.map(buildDocsPage), buildLandingPage(), buildNotFoundPage(), buildSitemap()]);
}

async function main() {
  const versionInfo = JSON.parse(await read(buildDir, 'version.json'));

  const fullWrapper = `<!doctype html>
<html ng-app>
  <head>
    <script src="${SITE_URL}angular.min.js"></script>
  </head>
  <body>
    %HTML%
  </body>
</html>`;
  const appWrapper = app => `<body ng-app="${app}">\n  %HTML%\n</body>`;

  const [files, landingExamples] = await Promise.all([
    copyLibrary(versionInfo.version),
    Promise.all([
      readLandingExample('hello', fullWrapper),
      readLandingExample('todo', appWrapper('todoApp'), true),
      readLandingExample('component', appWrapper('ratingApp'), true),
      readLandingExample('form', '%HTML%')
    ]),
    new Dgeni([require('../docs/config')]).generate(),
    copyAssets()
  ]);

  await Promise.all([buildApps(landingExamples), buildPages(versionInfo, files, landingExamples)]);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
