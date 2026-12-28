const { test, expect } = require('@playwright/test');

test.describe('Trusted Types', () => {
  // jQuery < 4 writes strings to `innerHTML` as soon as it is loaded, and AngularJS gives strings to every jQuery
  test.skip(({ baseURL }) => /\/jquery(-4)?\/$/.test(baseURL), 'jQuery needs a `default` policy');

  test.beforeEach(async ({ page }) => {
    await page.goto('trusted-types/');
  });

  test('should render the templates and the values that $sce trusts', async ({ page }) => {
    await expect(page.locator('my-inline')).toHaveText('inline 2 text');
    await expect(page.locator('my-url')).toHaveText('url 2');
    await expect(page.locator('b.replaced')).toHaveText('replaced 2');
    await expect(page.locator('b.replaced-url')).toHaveText('replaced url 2');
    await expect(page.locator('svg > circle')).toHaveAttribute('r', '2');
    await expect(page.locator('svg > g > rect')).toHaveCount(1);
    await expect(page.locator('#svg-include circle')).toHaveAttribute('r', '1');
    await expect(page.locator('li')).toHaveText(['a', 'b']);
    await expect(page.locator('#include')).toHaveText('include 2');
    await expect(page.locator('#sanitized details > b')).toHaveText('sanitized');
    await expect(page.locator('#sanitized [onerror]')).toHaveCount(0);
    await expect(page.locator('#trusted b')).toHaveAttribute('title', 'x');
    await expect(page.locator('#prop b')).toHaveAttribute('title', 'x');
    await expect(page.locator('#prop-null')).toBeEmpty();
    await expect(page.locator('#model-prop b')).toHaveAttribute('title', 'x');
    await expect(page.locator('#expression')).toHaveText('a 1');
    await expect(page.locator('[ng-view]')).toHaveText('view 2');
    await expect(page.locator('[ng-message]')).toHaveText('required 2');
    await expect(page.frameLocator('iframe').locator('b')).toHaveText('trusted');
    await expect(page.locator('#special')).toHaveAttribute('(click)', '2');
    await expect(page.locator('my-scripts script').first()).toHaveAttribute('href', 'ng-src.js');
    await expect(page.locator('my-scripts script').last()).toHaveAttribute('xlink:href', 'ng-src.js');
    await expect(page.locator('my-scripts object')).toHaveAttribute('data', 'ng-src.js');
    await expect(page.locator('#jsonp')).toHaveText('jsonp');
    await page.waitForFunction(() => window.loadedByNgSrc);

    // The namespace must be right too
    expect(await page.locator('circle, rect').evaluateAll(nodes => nodes.map(node => node.namespaceURI))).toEqual(
      Array(3).fill('http://www.w3.org/2000/svg')
    );
    // Observers get strings
    expect(await page.evaluate(() => window.observed)).toBe('<b title="x">trusted</b>');
    expect(await page.evaluate(() => window.violations)).toEqual([]);
  });

  test('should refuse the strings of the application', async ({ page }) => {
    const errors = await page.evaluate(() => {
      const { element } = window.angular;
      const injector = element(document.documentElement).injector();
      const $compile = injector.get('$compile');
      const $httpBackend = injector.get('$httpBackend');
      const { iframeAttrs } = window;
      const html = '<b>x</b><i>y</i>';
      const getError = fn => {
        try {
          return String(fn());
        } catch (e) {
          return e.name;
        }
      };
      return {
        element: getError(() => element(html)),
        html: getError(() => element(document.body).html(html)),
        append: getError(() => element(document.body).append(html)),
        compile: getError(() => $compile(html)),
        attr: getError(() => iframeAttrs.$set('srcdoc', html)),
        attrCopy: getError(() => iframeAttrs.$set('srcdoc', iframeAttrs.srcdoc)),
        jsonp: getError(() => $httpBackend('JSONP', 'https://other.test/?callback=JSON_CALLBACK')),
        attrName: getError(() => iframeAttrs.$set('x', '', true, '(x)><img src=x onerror=alert(1)'))
      };
    });
    expect(new Set(Object.values(errors))).toEqual(new Set(['TypeError']));
    expect(Object.keys(errors)).toHaveLength(8);
  });

  test('should accept JSONP URLs of other sites if $sce trusts them', async ({ page }) => {
    await page.route('https://other.test/**', route => {
      const callback = new URL(route.request().url()).searchParams.get('callback');
      return route.fulfill({ contentType: 'text/javascript', body: callback + '("other")' });
    });
    const data = await page.evaluate(() => {
      const injector = window.angular.element(document.documentElement).injector();
      const url = injector.get('$sce').trustAsResourceUrl('https://other.test/');
      const promise = injector.get('$http').jsonp(url);
      injector.get('$rootScope').$digest();
      return promise.then(response => response.data);
    });
    expect(data).toBe('other');
    expect(await page.evaluate(() => window.violations)).toEqual([]);
  });

  test('should support setters that replace those of the browser', async ({ page }) => {
    const text = await page.evaluate(() => {
      const { get, set } = Object.getOwnPropertyDescriptor(Element.prototype, 'innerHTML');
      const node = document.createElement('div');
      Object.defineProperty(node, 'innerHTML', {
        get,
        set(value) {
          set.call(this, value);
        }
      });
      node.setAttribute('ng-bind-html', '$ctrl.trustedHtml');
      const { element } = window.angular;
      const scope = element(document.body).scope();
      element(document.body).injector().get('$compile')(node)(scope);
      scope.$digest();
      return node.textContent;
    });
    expect(text).toBe('trusted');
  });

  test('should accept the TrustedHTML objects of the application', async ({ page }) => {
    const texts = await page.evaluate(() => {
      const { element } = window.angular;
      const injector = element(document.documentElement).injector();
      const html = window.trustedTypes
        .createPolicy('app', { createHTML: s => s })
        .createHTML('<b>{{ 1 + 1 }}</b><i>y</i>');
      const compiled = injector.get('$compile')(html)(injector.get('$rootScope').$new());
      injector.get('$rootScope').$digest();
      return [
        element(html).text(),
        element(document.createElement('div')).html(html).text(),
        element(document.createElement('div')).append(html).text(),
        compiled.text(),
        window.iframeAttrs.$set('srcdoc', html) || document.querySelector('iframe').getAttribute('srcdoc')
      ];
    });
    expect(texts).toEqual(['{{ 1 + 1 }}y', '{{ 1 + 1 }}y', '{{ 1 + 1 }}y', '2y', '<b>{{ 1 + 1 }}</b><i>y</i>']);
    expect(await page.evaluate(() => window.violations)).toEqual([]);
  });
});
