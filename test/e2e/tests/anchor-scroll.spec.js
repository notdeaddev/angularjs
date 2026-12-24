const { test, expect } = require('@playwright/test');

test.describe('$anchorScroll', () => {
  test('should scroll to #bottom when clicking #top and vice versa', async ({ page }) => {
    const top = page.locator('#top');
    const bottom = page.locator('#bottom');

    await page.goto('anchor-scroll/');
    await expect(top).toBeInViewport();
    await expect(bottom).not.toBeInViewport();

    await top.click();
    await expect(top).not.toBeInViewport();
    await expect(bottom).toBeInViewport();

    await bottom.click();
    await expect(top).toBeInViewport();
    await expect(bottom).not.toBeInViewport();
  });

  test.describe('with `yOffset`', () => {
    const yOffset = 50;
    let buttons, lastAnchor, anchorHeight;

    test.beforeEach(async ({ page }) => {
      await page.goto('anchor-scroll-y-offset/');
      buttons = page.getByRole('button');
      lastAnchor = page.locator('#anchor-5');
      anchorHeight = (await lastAnchor.boundingBox()).height;
    });

    test('should scroll to the correct anchor when clicking each button', async ({ page }) => {
      await setViewportHeight(page, anchorHeight - 10);

      await expect(buttons).toHaveCount(5);
      for (let i = 0; i < 5; i++) {
        await buttons.nth(i).click();
        await expect(page.locator(`#anchor-${i + 1}`)).toBeInViewport();
      }
      await expectTop(lastAnchor, yOffset);
    });

    test('should automatically scroll when navigating to a URL with a hash', async ({ page }) => {
      await setViewportHeight(page, anchorHeight - 10);

      // Test updating `$location.url()` from within the app
      await expect(lastAnchor).not.toBeInViewport();
      await page.evaluate(() => {
        const injector = window.angular.element(document.body).injector();
        injector.get('$rootScope').$apply(() => injector.get('$location').url('#anchor-5'));
      });
      await expect(lastAnchor).toBeInViewport();
      await expectTop(lastAnchor, yOffset);

      // Test navigating to the URL directly
      await page.evaluate(() => window.scrollTo(0, 0));
      await expect(lastAnchor).not.toBeInViewport();
      await page.reload();
      await expect(lastAnchor).toBeInViewport();
      await expectTop(lastAnchor, yOffset);
    });

    test('should not scroll "overzealously"', async ({ page }) => {
      await setViewportHeight(page, anchorHeight + yOffset / 2);

      await lastAnchor.evaluate(anchor => anchor.scrollIntoView());
      await expectTop(lastAnchor, yOffset / 2);

      await buttons.last().click();
      await expect(lastAnchor).toBeInViewport();
      await expectTop(lastAnchor, yOffset);
    });
  });

  // Helpers
  function setViewportHeight(page, height) {
    return page.setViewportSize({ width: page.viewportSize().width, height });
  }

  function expectTop(locator, top) {
    return expect.poll(async () => Math.round((await locator.boundingBox()).y)).toBe(top);
  }
});
