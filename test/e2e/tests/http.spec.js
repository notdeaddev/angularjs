const { test, expect } = require('@playwright/test');
const whenStable = require('./when-stable');

test.describe('$http', () => {
  test('should correctly update the outstanding request count', async ({ page }) => {
    await page.goto('http/');
    await whenStable(page);
    // Not `toHaveText()`, which would retry until the response arrives, even if the count were wrong
    expect(await page.locator('p').textContent()).toBe('Hello, world!');
  });
});
