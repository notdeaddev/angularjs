'use strict';

const { test, expect } = require('@playwright/test');
const docsPage = require('../docs-page');

test.describe('service pages', () => {
  test('should show the related provider if there is one', async ({ page }) => {
    const providerLink = page.locator('ol.api-profile-header-structure li a').first();

    await page.goto(docsPage('api/ng/service/$compile'));
    await expect(providerLink).toHaveText('- $compileProvider');
    await expect(providerLink).toHaveAttribute('href', /api\/ng\/provider\/\$compileProvider/);

    await page.goto(docsPage('api/ng/service/$q'));
    await expect(page.locator('.main-body h1')).toHaveText('$q');
    await expect(providerLink).not.toHaveText('- $compileProvider');
    await expect(providerLink).not.toHaveAttribute('href', /api\/ng\/provider\/\$compileProvider/);
  });

  test('should show parameter defaults', async ({ page }) => {
    await page.goto(docsPage('api/ng/service/$timeout'));
    await expect(page.locator('.input-arguments p em').first()).toContainText('(default: 0)');
  });
});
