const { test, expect } = require('@playwright/test');

test.describe('require parent controller on html element', () => {
  test('should not use the html element as the parent element', async ({ page }) => {
    await page.goto('directive-require-html/');
    await expect(page.locator('#container')).toContainText(
      "Controller 'requireTargetDirective', required by directive 'requireDirective', can't be found!"
    );
  });
});
