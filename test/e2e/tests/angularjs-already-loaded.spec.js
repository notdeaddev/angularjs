const { test, expect } = require('@playwright/test');

test.describe('App where AngularJS is loaded more than once', () => {
  test('should have the interpolated text', async ({ page }) => {
    await page.goto('angularjs-already-loaded/');
    await expect(page.locator('p')).toHaveText('Hello, world!');
  });
});
