'use strict';

const { defineConfig } = require('@playwright/test');

const origin = `http://localhost:${process.env.E2E_PORT || 8000}`;
const browserName = process.env.E2E_BROWSER || 'chromium';

module.exports = defineConfig({
  outputDir: 'build/e2e-results',
  forbidOnly: !!process.env.CI,
  fullyParallel: true,
  workers: process.env.CI ? '100%' : '50%',
  reporter: process.env.CI ? [['github'], ['list']] : 'dot',
  use: {
    baseURL: origin,
    browserName,
    launchOptions: { executablePath: browserName === 'chromium' ? process.env.CHROME_BIN : undefined },
    trace: { mode: 'retain-on-failure', screenshots: false }
  },
  projects: [
    { name: 'angular', testDir: 'test/e2e/tests', use: { baseURL: `${origin}/e2e/fixtures/` } },
    { name: 'angular-jquery', testDir: 'test/e2e/tests', use: { baseURL: `${origin}/e2e/jquery/` } },
    { name: 'angular-jquery-4', testDir: 'test/e2e/tests', use: { baseURL: `${origin}/e2e/jquery-4/` } },
    // The specs of the examples are extracted from the documentation by `npm run docs`
    { name: 'examples', testDir: 'build/docs-e2e' },
    { name: 'docs', testDir: 'docs/app/e2e' }
  ],
  webServer: {
    command: 'node test/e2e/server.js',
    url: `${origin}/e2e/fixtures/sample/`
  }
});
