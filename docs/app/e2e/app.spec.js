'use strict';

const { test, expect } = require('@playwright/test');
const docsPage = require('./docs-page');

test.describe('documentation app', () => {
  let errors, mainHeader, robots;

  test.beforeEach(({ page, baseURL }) => {
    errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      const { url } = message.location();
      const isExternal = url && !url.startsWith(baseURL);
      const isFavicon = url.endsWith('/favicon.ico');
      if (message.type() === 'error' && !isExternal && !isFavicon) errors.push(message.text());
    });

    mainHeader = page.locator('.main-body h1');
    robots = page.locator('meta[name="robots"][content="noindex"]');
  });

  test.describe('pages', () => {
    test.afterEach(() => {
      expect(errors).toEqual([]);
    });

    test('should display the service page when navigating directly', async ({ page }) => {
      await page.goto(docsPage('api/ng/directive/ngClick'));
      await expect(mainHeader).toHaveText('ngClick');
    });

    test('should include the files for the embedded examples from the same domain', async ({ page, baseURL }) => {
      await page.goto(docsPage('api/ng/directive/ngClick'));

      // This is technically an implementation detail, but if this changes, then there's a good
      // chance the deployment process changed
      const example = page.locator('iframe[name="example-ng-click"]');
      await expect(example).toHaveAttribute('src', /examples\/example-ng-click\/index\.html/);

      // Ensure the included file is from the same domain
      const script = example.contentFrame().locator('script').first();
      expect(await script.evaluate(element => element.src)).toContain(baseURL);
    });

    test('should be resilient to trailing slashes', async ({ page }) => {
      await page.goto(docsPage('api/ng/function/angular.noop/'));
      await expect(mainHeader).toHaveText('angular.noop');
    });

    test('should be resilient to trailing "index"', async ({ page }) => {
      await page.goto(docsPage('api/ng/function/angular.noop/index'));
      await expect(mainHeader).toHaveText('angular.noop');
    });

    test('should redirect the former URLs', async ({ page }) => {
      await page.goto('/index.html#!/error/ng/areq?p0=Missing&p1=required');
      await expect(page).toHaveURL('/error/ng/areq?p0=Missing&p1=required');
      await expect(page.locator('.minerr-errmsg')).toHaveText("Argument 'Missing' is required");
    });

    test('should not parse the parameters of error pages as HTML', async ({ page }) => {
      const p0 = '<img src=x onerror=alert(1)>javascript:alert(1)';
      await page.goto(docsPage(`error/ng/areq?p0=${encodeURIComponent(p0)}`));
      await expect(page.locator('.minerr-errmsg')).toHaveText(`Argument '${p0}' is {1}`);
      await expect(page.locator('.minerr-errmsg *')).toHaveCount(0);
    });

    test('should display formatted error messages on error doc pages', async ({ page }) => {
      await page.goto(docsPage('error/ng/areq?p0=Missing&p1=not%20a%20function,%20got%20undefined'));
      await expect(page.locator('.minerr-errmsg')).toHaveText("Argument 'Missing' is not a function, got undefined");
    });

    test('should not have "noindex" if the page exists', async ({ page }) => {
      await page.goto(docsPage('api'));
      await expect(robots).toHaveCount(0);
    });
  });

  test('should display an error if the page does not exist', async ({ page }) => {
    await page.goto(docsPage('api/does/not/exist'));
    await expect(mainHeader).toHaveText('Oops!');
  });

  test('should respond with 404 and "noindex" if the page does not exist', async ({ page }) => {
    const response = await page.goto(docsPage('api/does/not/exist'));
    expect(response.status()).toBe(404);
    await expect(robots).toBeAttached();
  });

  test('should be resilient to trailing "index/"', async ({ page }) => {
    await page.goto(docsPage('api/ng/function/angular.noop/index/'));
    await expect(page).toHaveURL(docsPage('api/ng/function/angular.noop'));
    await expect(mainHeader).toHaveText('angular.noop');
  });

  test('should display an error if the request of the page content fails', async ({ page }) => {
    await page.route('**/partials/api.html', route => route.fulfill({ status: 500 }));
    await page.goto(docsPage('guide'));
    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'API' }).click();
    await expect(page.getByText('This page could not be loaded')).toBeVisible();
  });

  test('should display the page if the app cannot be loaded', async ({ page }) => {
    await page.route('**/js/docsApp.min.js', route => route.abort());
    await page.goto(docsPage('api/ng/directive/ngClick'));
    await expect(mainHeader).toHaveText('ngClick');
  });
});
