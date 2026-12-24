const { test, expect } = require('@playwright/test');

test.describe('hidden thingy', () => {
  test('should pass', async ({ page }) => {
    const input = page.locator('input');

    await page.goto('input-hidden/');
    await expect(input).toHaveValue('');

    await page.getByRole('button').click();
    await expect(input).toHaveValue('{{ 7 * 6 }}');

    await page.goto('sample/');
    await page.goBack();
    // Playwright disables the back/forward cache, so the page is loaded anew. The browser must not have
    // restored the previous value, otherwise AngularJS would evaluate it, and we would get "42".
    await expect(input).toHaveValue('');
  });

  test('should prevent browser autofill on browser.refresh', async ({ page }) => {
    await page.goto('back2dom/');
    await enterExpression(page);

    await page.reload();
    await expectNotEvaluated(page);
  });

  test('should prevent browser autofill on location.reload', async ({ page }) => {
    await page.goto('back2dom/');
    await enterExpression(page);

    await Promise.all([page.waitForEvent('load'), page.evaluate(() => window.location.reload())]);
    await expectNotEvaluated(page);
  });

  test('should prevent browser autofill on history.back', async ({ page }) => {
    await page.goto('back2dom/');
    await enterExpression(page);

    await page.goto('sample/');
    await page.goBack();
    await expectNotEvaluated(page);
  });

  test('should prevent browser autofill on history.forward', async ({ page }) => {
    await page.goto('sample/');
    await page.goto('back2dom/');
    await enterExpression(page);

    await page.goBack();
    await page.goForward();
    await expectNotEvaluated(page);
  });

  // Helpers
  async function enterExpression(page) {
    await expect(page.locator('#input1')).toHaveValue('');
    await expect(page.locator('#input2')).toHaveValue('');

    await page.locator('textarea').fill('{{ internalFn() }}');

    await expect(page.locator('#input1')).toHaveValue('{{ internalFn() }}');
    await expect(page.locator('#input2')).toHaveValue('{{ internalFn() }}');
    await expectNotEvaluated(page);
  }

  async function expectNotEvaluated(page) {
    // The page has been compiled ...
    await expect(page.locator('html')).toHaveClass(/ng-scope/);
    // ... without the `hacked` class being added
    await expect(page.locator('body')).toHaveClass('');
  }
});
