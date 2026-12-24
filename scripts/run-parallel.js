#!/usr/bin/env node
'use strict';

// Runs the npm scripts given as arguments at the same time, one per CPU, and reports which ones failed.

const os = require('os');
const { spawn } = require('child_process');

const scripts = process.argv.slice(2);
const failures = [];

function run(script) {
  return new Promise(resolve => {
    const start = Date.now();
    // Buffered, so that the output of the suites does not mix
    let output = '';
    const child = spawn(`npm run --silent ${script}`, { shell: true });
    child.stdout.on('data', chunk => (output += chunk));
    child.stderr.on('data', chunk => (output += chunk));
    child.on('close', (code, signal) => {
      const failed = code !== 0; // null after a signal, e.g. when the memory is exhausted
      const time = ((Date.now() - start) / 1000).toFixed(1);
      console.log(
        `\n===== ${script}: ${failed ? `FAILED (${signal || code})` : 'passed'} in ${time}s =====\n${output.trim()}`
      );
      if (failed) failures.push(script);
      resolve();
    });
  });
}

async function worker() {
  while (scripts.length) await run(scripts.shift());
}

Promise.all(Array.from({ length: os.availableParallelism() }, worker)).then(() => {
  console.log(failures.length ? `\nFAILED: ${failures.join(', ')}` : '\nAll suites passed');
  process.exitCode = failures.length ? 1 : 0;
});
