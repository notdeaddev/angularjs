'use strict';

const { test, expect } = require('@playwright/test');
const docsPage = require('../docs-page');

test.describe('API pages', () => {
  test('should display links to code on GitHub', async ({ page }) => {
    await page.goto(docsPage('api/ng/service/$http'));
    await expect(page.locator('.improve-docs')).toHaveAttribute(
      'href',
      /^https:\/\/github\.com\/[\w-]+\/[\w.-]+\/edit\/.+\/src\/ng\/http\.js/
    );
    await expect(page.locator('.view-source')).toHaveAttribute(
      'href',
      /^https:\/\/github\.com\/[\w-]+\/[\w.-]+\/tree\/.+\/src\/ng\/http\.js#L\d+/
    );
  });

  test('should display the service page when navigating directly', async ({ page }) => {
    await page.goto(docsPage('api/ng/directive/ngClick'));
    await expect(page.locator('.main-body h1')).toHaveText('ngClick');
  });

  test('should show the functioning input directive example', async ({ page }) => {
    await page.goto(docsPage('api/ng/directive/input'));

    const example = page.frameLocator('[name="example-input-directive"]');
    await example.locator('[ng-model="user.name"]').fill('guest!!!');
    await expect(example.locator('tt').first()).toContainText('guest!!!');
  });

  test('should trim indentation from code blocks', async ({ page }) => {
    await page.goto(docsPage('api/ng/type/$rootScope.Scope'));

    const codeBlocks = page.locator('pre > code.lang-js');
    await expect(codeBlocks.locator('span').first()).toBeAttached();
    for (const codeBlock of await codeBlocks.all()) {
      await expect(codeBlock.locator('span').first()).not.toHaveText(/^\W+$/);
    }
  });
});
