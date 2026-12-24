const { test, expect } = require('@playwright/test');

// Sample E2E test:
test.describe('Sample', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('sample/');
  });

  test('should have the interpolated text', async ({ page }) => {
    await expect(page.locator('p')).toHaveText('Hello, world!');
  });

  test('should insert the ng-cloak styles', async ({ page }) => {
    await page.evaluate(() => {
      const span = document.createElement('span');
      span.className = 'ng-cloak foo';
      span.textContent = 'foo';
      document.body.appendChild(span);
    });
    await expect(page.locator('.foo')).toHaveCSS('display', 'none');
  });
});
