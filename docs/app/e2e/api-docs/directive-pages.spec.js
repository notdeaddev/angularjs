'use strict';

const { test, expect } = require('@playwright/test');
const docsPage = require('../docs-page');

test.describe('directives', () => {
  test.describe('parameter section', () => {
    test('should show the directive name only if it is a param (attribute) with a value', async ({ page }) => {
      const paramNames = page.locator('.input-arguments tr td:nth-child(1)');

      await page.goto(docsPage('api/ng/directive/ngInclude'));
      await expect(paramNames.filter({ hasText: /^\s*ngInclude\s*\|\s*src\s*$/ })).toHaveCount(1);

      await page.goto(docsPage('api/ngRoute/directive/ngView'));
      await expect(page.locator('.main-body h1')).toHaveText('ngView');
      await expect(paramNames).not.toHaveCount(0);
      await expect(paramNames.filter({ hasText: /^\s*ngView\s*$/ })).toHaveCount(0);
    });
  });

  test.describe('usage section', () => {
    test('should show the directive name if it is a param (attribute) with a value', async ({ page }) => {
      await page.goto(docsPage('api/ng/directive/ngInclude'));
      await expectUsages(page, 'ng-include');
    });

    test('should show the directive name if it is a void param (attribute)', async ({ page }) => {
      await page.goto(docsPage('api/ngRoute/directive/ngView'));
      await expectUsages(page, 'ng-view');
    });
  });
});

async function expectUsages(page, directiveName) {
  // Based on the type of directive usage, the directive name will show up in the code block
  // with a specific class
  for (const [type, className] of [
    ['element', 'tag'],
    ['attribute', 'atn'],
    ['CSS class', 'atv']
  ]) {
    const usage = page.locator('.usage li', { hasText: `as ${type}` });
    await expect(usage.locator(`span.${className}`, { hasText: directiveName }).first()).toBeVisible();
  }
}
