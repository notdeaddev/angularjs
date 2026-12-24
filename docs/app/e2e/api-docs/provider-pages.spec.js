'use strict';

const { test, expect } = require('@playwright/test');
const docsPage = require('../docs-page');

test.describe('provider pages', () => {
  test('should show the related service', async ({ page }) => {
    await page.goto(docsPage('api/ng/provider/$compileProvider'));
    const serviceLink = page.locator('ol.api-profile-header-structure li a').first();
    await expect(serviceLink).toHaveText('- $compile');
    await expect(serviceLink).toHaveAttribute('href', /api\/ng\/service\/\$compile/);
  });
});
