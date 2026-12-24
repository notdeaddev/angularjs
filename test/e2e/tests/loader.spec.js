const { test, expect } = require('@playwright/test');

test.describe('angular-loader', () => {
  test('should not be broken by loading the modules before core', async ({ page }) => {
    await page.goto('loader/');
    await expect(page.locator('p')).toHaveText('Hello, world!');
  });
});
