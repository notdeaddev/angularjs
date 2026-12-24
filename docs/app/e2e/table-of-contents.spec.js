'use strict';

const { test, expect } = require('@playwright/test');
const docsPage = require('./docs-page');

/**
 * This scenario checks the presence of the table of contents for a sample of pages - API and guide.
 * The expectations are kept vague so that they can be easily adjusted when the docs change.
 */
test.describe('table of contents', () => {
  // `sections` is the number of sections, and `children` the number of children of the section at `index`
  [
    {
      type: 'provider',
      path: 'api/ng/provider/$controllerProvider',
      titles: ['Overview', 'Methods'],
      sections: 2,
      index: 1,
      children: 2
    },
    {
      type: 'service',
      path: 'api/ng/service/$controller',
      titles: ['Overview', 'Usage'],
      sections: 3,
      index: 2,
      children: 2
    },
    {
      type: 'directive',
      path: 'api/ng/directive/input',
      titles: ['Overview', 'Usage', 'Directive Info'],
      sections: 4,
      index: 2,
      children: 1
    },
    {
      type: 'function',
      path: 'api/ng/function/angular.bind',
      titles: ['Overview', 'Usage'],
      sections: 2,
      index: 1,
      children: 2
    },
    {
      type: 'type',
      path: 'api/ng/type/ModelOptions',
      titles: ['Overview', 'Methods'],
      sections: 2,
      index: 1,
      children: 2
    },
    {
      type: 'filter',
      path: 'api/ng/filter/date',
      titles: ['Overview', 'Usage'],
      sections: 3,
      index: 1,
      children: 2
    },
    { type: 'guide', path: 'guide/services', titles: [], sections: 5, index: 1, children: 3 }
  ].forEach(({ type, path, titles, sections, index, children }) => {
    test(`on ${type} pages`, async ({ page }) => {
      await page.goto(docsPage(path));

      const toc = page.locator('toc-container > div > toc-tree');
      for (const title of titles) {
        await expect(toc).toContainText(title);
      }

      const tocFirstLevel = toc.locator('> ul > li');
      await expect(tocFirstLevel).toHaveCount(sections);
      await expect(tocFirstLevel.nth(index).locator('li')).toHaveCount(children);
    });
  });

  test('should navigate to the correct section when a TOC link is clicked', async ({ page }) => {
    await page.goto(docsPage('guide/services'));

    const tocLink = page.locator('toc-container > div > toc-tree a').nth(1);
    const id = (await tocLink.getAttribute('href')).split('#').pop();
    await tocLink.click();
    await expect(page).toHaveURL(`${docsPage('guide/services')}#${id}`);
    // The section must be right below the fixed header
    await expect
      .poll(() => page.evaluate(id => document.getElementById(id).getBoundingClientRect().top, id))
      .toBeLessThan(200);
  });
});
