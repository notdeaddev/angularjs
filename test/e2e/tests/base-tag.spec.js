const { test, expect } = require('@playwright/test');

test.describe('SCE URL policy when base tags are present', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('base-tag/');
  });

  test('allows the page URL (location.href)', async ({ page }) => {
    expect(await isTrustedUrl(page, page.url())).toBe(true);
  });

  test('blocks off-origin URLs', async ({ page }) => {
    expect(await isTrustedUrl(page, 'http://evil.com')).toBe(false);
  });

  test('allows relative URLs ("/relative")', async ({ page }) => {
    expect(await isTrustedUrl(page, '/relative')).toBe(true);
  });

  test('allows absolute URLs from the base origin', async ({ page }) => {
    expect(await isTrustedUrl(page, 'http://www.example.com/path/to/file.html')).toBe(true);
  });

  test('tracks changes to the base URL', async ({ page }) => {
    await page.evaluate(() => {
      document.querySelector('base').href = 'http://xxx.example.com/';
    });
    expect(await isTrustedUrl(page, 'http://xxx.example.com/path/to/file.html')).toBe(true);
    expect(await isTrustedUrl(page, 'http://www.example.com/path/to/file.html')).toBe(false);
  });

  // Helpers
  function isTrustedUrl(page, url) {
    return page.evaluate(url => window.isTrustedUrl(url), url);
  }
});
