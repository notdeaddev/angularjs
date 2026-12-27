/* global createTrustedTypesPolicy: false, trustedTypesPolicy: true */

// The enforcement by the CSP is covered by the end-to-end tests
describe('$$trustedTypes', function () {
  var isTrustedHtml = function (value) {
    return value instanceof window.TrustedHTML;
  };

  describe('policy', function () {
    it('should be named `angularjs` and return the strings unchanged', function () {
      var createPolicy = jasmine.createSpy('createPolicy').and.callFake(function (name, rules) {
        return rules;
      });
      var policy = createTrustedTypesPolicy({ TrustedHTML: noop, trustedTypes: { createPolicy: createPolicy } });

      expect(createPolicy.calls.count()).toBe(1);
      expect(createPolicy.calls.argsFor(0)[0]).toBe('angularjs');
      expect(policy.createHTML('a')).toBe('a');
      expect(policy.createScript('a')).toBe('a');
      expect(policy.createScriptURL('a')).toBe('a');
    });

    it('should be null when the browser or the CSP does not support it', function () {
      var createPolicy = jasmine.createSpy('createPolicy').and.throwError('refused');

      expect(createTrustedTypesPolicy({})).toBe(null);
      // The usual polyfill
      expect(createTrustedTypesPolicy({ trustedTypes: { createPolicy: identity } })).toBe(null);
      expect(createTrustedTypesPolicy({ TrustedHTML: noop, trustedTypes: { createPolicy: createPolicy } })).toBe(null);
      expect(createPolicy).toHaveBeenCalled();
    });

    it('should be shared by all the injectors', function () {
      trustedTypesPolicy = undefined;
      spyOn(window.trustedTypes, 'createPolicy').and.callThrough();
      createInjector(['ng']).get('$$trustedTypes');
      createInjector(['ng']).get('$$trustedTypes');
      expect(window.trustedTypes.createPolicy).toHaveBeenCalledTimes(1);
    });
  });

  describe('without a policy', function () {
    var originalPolicy;

    beforeEach(function () {
      originalPolicy = trustedTypesPolicy;
      trustedTypesPolicy = null;
    });

    afterEach(function () {
      trustedTypesPolicy = originalPolicy;
    });

    it('should return the strings', inject(function ($$trustedTypes) {
      var iframe = window.document.createElement('iframe');
      var element = jqLite('<div></div>');

      expect($$trustedTypes.html('<b>')).toBe('<b>');
      expect($$trustedTypes.scriptUrl('/a')).toBe('/a');
      expect($$trustedTypes.elementHtml('<b>')).toBe('<b>');
      expect($$trustedTypes.attribute(iframe, 'srcdoc', 'html', '<b>')).toBe('<b>');
      expect($$trustedTypes.property(iframe, 'srcdoc', 'html', '<b>')).toBe('<b>');
      $$trustedTypes.setHtml(element, '<b>x</b>');
      expect(element.text()).toBe('x');
    }));
  });

  it('should only convert strings', inject(function ($$trustedTypes) {
    expect(isTrustedHtml($$trustedTypes.html('<b>'))).toBe(true);
    expect($$trustedTypes.scriptUrl('/a') instanceof window.TrustedScriptURL).toBe(true);
    expect($$trustedTypes.html(undefined)).toBe(undefined);
    expect($$trustedTypes.html(null)).toBe(null);
  }));

  it('should not give an object to jQuery', inject(function ($$trustedTypes) {
    var element = jqLite('<div></div>');
    expect(isTrustedHtml($$trustedTypes.elementHtml('<b></b>'))).toBe(_jqLiteMode);
    $$trustedTypes.setHtml(element, '<b>x</b>');
    expect(sortedHtml(element)).toBe('<div><b>x</b></div>');
  }));

  it('should only convert the attributes and properties that need the type of the context', inject(function (
    $$trustedTypes
  ) {
    var iframe = window.document.createElement('iframe');
    var svgScript = window.document.createElementNS('http://www.w3.org/2000/svg', 'script');

    expect(isTrustedHtml($$trustedTypes.attribute(iframe, 'srcdoc', 'html', 'a'))).toBe(true);
    expect($$trustedTypes.attribute(iframe, 'srcdoc', 'resourceUrl', 'a')).toBe('a');
    expect($$trustedTypes.attribute(iframe, 'srcdoc', 'url', 'a')).toBe('a');
    expect($$trustedTypes.attribute(iframe, 'src', 'resourceUrl', 'a')).toBe('a');
    expect(
      $$trustedTypes.attribute(svgScript, 'xlink:href', 'resourceUrl', 'a') instanceof window.TrustedScriptURL
    ).toBe(true);

    expect(isTrustedHtml($$trustedTypes.property(iframe, 'innerHTML', 'html', 'a'))).toBe(true);
    expect($$trustedTypes.property(iframe, 'innerHTML', 'html', null).toString()).toBe('');
    expect($$trustedTypes.property(iframe, 'innerHTML', 'js', 'a')).toBe('a');
    expect($$trustedTypes.property(iframe, 'src', 'resourceUrl', 'a')).toBe('a');
    expect($$trustedTypes.property(window.document.createElement('my-element'), 'content', 'html', 'a')).toBe('a');
  }));

  if (_jqLiteMode) {
    it('should be parsed by jqLite', inject(function ($$trustedTypes) {
      var html = $$trustedTypes.html('<td>a</td><td>b</td>');
      expect(jqLite(html).length).toBe(2);
      expect(jqLite(html)[0].nodeName).toBe('TD');
      expect(jqLite('<tr></tr>').append(html).text()).toBe('ab');
      expect(jqLite('<tr></tr>').html(html).text()).toBe('ab');
    }));

    it('should not be used by jqLite for the strings that it gets', function () {
      var parsed = [];
      var div = window.document.createElement('div');
      Object.defineProperty(div, 'innerHTML', {
        get: noop,
        set: function (value) {
          parsed.push(value);
        }
      });
      spyOn(window.document, 'createElement').and.returnValue(div);
      jqLite('<b>a</b><i>b</i>');
      jqLite(div).html('<b>a</b>');
      expect(parsed).toEqual(['<b>a</b><i>b</i>', '<b>a</b>']);
    });
  }

  describe('attributes', function () {
    var setAttribute, attrs;

    function compileIframe($compile, $rootScope, $sce) {
      setAttribute = spyOn(window.HTMLIFrameElement.prototype, 'setAttribute').and.callThrough();
      $rootScope.html = $sce.trustAsHtml('<b>a</b>');
      $compile('<iframe ng-attr-srcdoc="{{ html }}" get-attrs></iframe>')($rootScope);
      $rootScope.$digest();
    }

    beforeEach(
      module(function ($compileProvider) {
        $compileProvider.directive('getAttrs', function () {
          return function (scope, element, attr) {
            attrs = attr;
          };
        });
      })
    );

    it('should convert the result of an interpolation, but give strings to the directives', inject(function (
      $compile,
      $rootScope,
      $sce
    ) {
      compileIframe($compile, $rootScope, $sce);
      var observer = jasmine.createSpy('observer');
      attrs.$observe('srcdoc', observer);
      $rootScope.html = $sce.trustAsHtml('<b>b</b>');
      $rootScope.$digest();

      // jQuery < 4 converts all values to strings
      expect(isTrustedHtml(setAttribute.calls.mostRecent().args[1])).toBe(_jqLiteMode);
      expect(observer).toHaveBeenCalledOnceWith('<b>b</b>');
      expect(attrs.srcdoc).toBe('<b>b</b>');
    }));

    it('should not convert the values of `$set()`', inject(function ($compile, $rootScope, $sce) {
      compileIframe($compile, $rootScope, $sce);
      ['<b>c</b>', '<b>a</b>'].forEach(function (value) {
        attrs.$set('srcdoc', value);
        expect(setAttribute.calls.mostRecent().args).toEqual(['srcdoc', value]);
      });
    }));

    it('should only trust special attribute names that are valid', inject(function (
      $compile,
      $rootScope,
      $sce,
      $$trustedTypes
    ) {
      compileIframe($compile, $rootScope, $sce);
      spyOn($$trustedTypes, 'html').and.callThrough();

      attrs.$set('a', '', true, '(a)');
      expect($$trustedTypes.html).toHaveBeenCalledOnceWith('<span (a)>');

      forEach(['(a)><b', '(a) b', '(a)/b', '(a)=b', '(a)"', "(a)'", '(a)<b'], function (name) {
        attrs.$set('a', '', true, name);
      });
      expect($$trustedTypes.html).toHaveBeenCalledTimes(1);
    }));
  });

  it('should not trust the bindings when `$sce` is disabled', function () {
    module(function ($sceProvider) {
      $sceProvider.enabled(false);
    });
    inject(function ($compile, $rootScope, $$trustedTypes) {
      spyOn($$trustedTypes, 'setHtml');
      spyOn($$trustedTypes, 'attribute');
      spyOn($$trustedTypes, 'property');
      $rootScope.html = '<b>a</b>';

      var element = $compile(
        '<div><p ng-bind-html="html"></p><p ng-prop-inner_h_t_m_l="html"></p><iframe ng-attr-srcdoc="{{ html }}"></iframe></div>'
      )($rootScope);
      $rootScope.$digest();

      expect(element.text()).toBe('aa');
      expect(element.find('iframe').attr('srcdoc')).toBe('<b>a</b>');
      expect($$trustedTypes.setHtml).not.toHaveBeenCalled();
      expect($$trustedTypes.attribute).not.toHaveBeenCalled();
      expect($$trustedTypes.property).not.toHaveBeenCalled();
      dealoc(element);
    });
  });
});
