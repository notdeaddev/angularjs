const { test, expect } = require('@playwright/test');

test.describe('Customizing the jqLite / jQuery version', () => {
  test('should be able to force jqLite', async ({ page }) => {
    await page.goto('ng-jq/');
    await expect(page.locator('span')).toHaveText('jqLite');
  });

  test('should be able to use a specific version jQuery', async ({ page }) => {
    await page.goto('ng-jq-jquery/');
    await expect(page.locator('span')).toHaveText('custom');
  });
});
