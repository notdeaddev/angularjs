'use strict';

// Runs the Promises/A+ conformance suite against src/ng/q.js

const fs = require('fs');
const path = require('path');
const vm = require('vm');

// The helpers that q.js expects from src/Angular.js and src/minErr.js
const helpers = {
  isFunction: value => typeof value === 'function',
  isPromiseLike: obj => obj && typeof obj.then === 'function',
  isObject: value => value !== null && typeof value === 'object',
  isUndefined: value => typeof value === 'undefined',
  extend: Object.assign,
  minErr: (module, ErrorConstructor) => (code, template) =>
    new (ErrorConstructor || Error)(`[${module}:${code}] ${template}`)
};

const qPath = path.join(__dirname, '../../src/ng/q.js');
const loadQFactory = vm.runInThisContext(
  `(function (${Object.keys(helpers)}) {${fs.readFileSync(qPath, 'utf8')}\nreturn qFactory;})`,
  { filename: qPath }
);
const $q = loadQFactory(...Object.values(helpers))(process.nextTick, () => {});

// The conformance tests are written for Mocha, but only use what Jasmine offers too.
global.adapter = { resolved: $q.resolve, rejected: $q.reject, deferred: $q.defer };
global.specify = it;

const testsDir = path.dirname(require.resolve('promises-aplus-tests/lib/tests/2.1.2.js'));
describe('Promises/A+', () => {
  fs.readdirSync(testsDir)
    .filter(file => file.endsWith('.js'))
    .forEach(file => require(path.join(testsDir, file)));
});
