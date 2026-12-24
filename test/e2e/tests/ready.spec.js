const { test, expect } = require('@playwright/test');

test.describe('Firing a callback on ready', () => {
  const text = 'This div is loaded after scripts.';

  test.beforeEach(async ({ page }) => {
    await page.goto('ready/');
  });

  test('should not have the div available immediately', async ({ page }) => {
    expect(await page.evaluate(() => window.beforeReady)).toBe(null);
  });

  test('should wait for document ready', async ({ page }) => {
    await expect.poll(() => page.evaluate(() => window.afterReady)).toBe(text);
    await expect.poll(() => page.evaluate(() => window.afterReadyMethod)).toBe(text);
  });

  test('should be asynchronous', async ({ page }) => {
    expect(await page.evaluate(() => window.afterReadySync)).toBe(undefined);
    expect(await page.evaluate(() => window.afterReadyMethodSync)).toBe(undefined);
  });
});
