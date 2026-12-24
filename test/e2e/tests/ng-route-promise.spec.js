const { test, expect } = require('@playwright/test');
const whenStable = require('./when-stable');

// These specs check that AngularJS does not report being stable while a route is being resolved,
// so they must not use assertions that retry.
test.describe('ngRoute promises', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('ng-route-promise/');
  });

  test('should wait for route promises', async ({ page }) => {
    await whenStable(page);
    expect(await page.locator('li').count()).toBe(5);
  });

  test('should time out if the promise takes long enough', async ({ page }) => {
    let isStable = false;
    const stable = whenStable(page).then(() => {
      isStable = true;
    });

    await page.waitForTimeout(1000);
    expect(isStable).toBe(false);
    await stable;
  });

  test('should wait for route promises when navigating to another route', async ({ page }) => {
    await page.evaluate(() => {
      const injector = window.angular.element(document.documentElement).injector();
      injector.get('$rootScope').$apply(() => injector.get('$location').url('/foo2'));
    });
    await whenStable(page);
    expect((await page.locator('body').innerText()).trim()).toBe('5');
  });
});
