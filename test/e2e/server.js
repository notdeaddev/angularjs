/**
 * Static file server for the end-to-end tests:
 *  - `/e2e/fixtures/<name>/<file>`: a file of a fixture, or else of `build/` (e.g. `angular.js`)
 *  - `/e2e/jquery/<name>/<file>`: the same, with jQuery loaded before AngularJS
 *  - `/node_modules/<file>`
 *  - anything else: the documentation in `build/docs/`, served the way GitHub Pages does it
 */

const fs = require('fs');
const http = require('http');
const path = require('path');

const root = path.resolve(__dirname, '../..');
const docs = path.join(root, 'build/docs');
const types = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.xml': 'application/xml'
};

function findFile(...candidates) {
  return candidates.find(file => fs.existsSync(file) && fs.statSync(file).isFile());
}

function resolveFile(pathname) {
  const [, fixture, file] = /^\/e2e\/(?:fixtures|jquery)\/([\w-]+)\/(.*)$/.exec(pathname) || [];
  if (fixture) {
    return findFile(path.join(__dirname, 'fixtures', fixture, file || 'index.html'), path.join(root, 'build', file));
  }
  if (pathname.startsWith('/node_modules/')) return findFile(path.join(root, pathname));

  const doc = path.join(docs, pathname);
  return findFile(doc, path.join(doc, 'index.html'), `${doc}.html`);
}

http
  .createServer((req, res) => {
    const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    let file = resolveFile(pathname);
    if (!file) {
      res.statusCode = 404;
      file = findFile(path.join(docs, '404.html'));
      if (!file) return res.end('Not Found');
    }

    let content = fs.readFileSync(file);
    if (pathname.startsWith('/e2e/jquery/') && file.endsWith('.html')) {
      content = content
        .toString()
        .replace('<script', '<script src="/node_modules/jquery/dist/jquery.js"></script>\n<script');
    }
    // For the example of the `ngCsp` directive, which is named `example.csp`
    if (/\.csp\//.test(pathname)) res.setHeader('Content-Security-Policy', "default-src 'self'");
    res.setHeader('Content-Type', types[path.extname(file)] || 'application/octet-stream');
    res.end(content);
  })
  .listen(process.env.E2E_PORT || 8000, 'localhost');
