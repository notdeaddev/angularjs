#!/usr/bin/env node
'use strict';

// Runs the npm scripts given as arguments at the same time, and reports which ones failed.

const { spawn } = require('child_process');

function run(script) {
  return new Promise(resolve => {
    const start = Date.now();
    // Buffered, so that the output of the suites does not mix
    let output = '';
    const child = spawn('npm', ['run', '--silent', script], { shell: true });
    child.stdout.on('data', chunk => (output += chunk));
    child.stderr.on('data', chunk => (output += chunk));
    child.on('close', code => {
      const time = ((Date.now() - start) / 1000).toFixed(1);
      console.log(`\n===== ${script}: ${code ? 'FAILED' : 'passed'} in ${time}s =====\n${output.trim()}`);
      resolve(code ? script : undefined);
    });
  });
}

Promise.all(process.argv.slice(2).map(run)).then(results => {
  const failed = results.filter(Boolean);
  console.log(failed.length ? `\nFAILED: ${failed.join(', ')}` : '\nAll suites passed');
  process.exitCode = failed.length ? 1 : 0;
});
