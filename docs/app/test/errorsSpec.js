'use strict';

describe('errors', function () {
  var $compile;
  var $location;
  var $rootScope;

  beforeEach(module('errors'));

  beforeEach(inject(function (_$compile_, _$location_, _$rootScope_) {
    $compile = _$compile_;
    $location = _$location_;
    $rootScope = _$rootScope_;
  }));

  function displayError(template, search) {
    $location.search(search || {});
    var element = angular.element('<pre error-display></pre>');
    element.text(template);
    return $compile(element)($rootScope);
  }

  describe('errorDisplay', function () {
    it('should display the template as it is if there are no parameters', function () {
      expect(displayError('foo = {0}').text()).toBe('foo = {0}');
    });

    it('should interpolate the template against `$location.search()`', function () {
      var element = displayError('{1}, {0}, {1}, {2}', { p0: 'foo', p1: 'bar' });
      expect(element.text()).toBe('bar, foo, bar, {2}');
    });

    it('should display parameters without a value, or with several values', function () {
      var element = displayError('{0}, {1}, {2}', { p0: '', p1: true, p2: ['a', 'b'] });
      expect(element.text()).toBe(', true, a,b');
    });

    it('should not interpolate the parameters', function () {
      $rootScope.secret = 'secret';
      var element = displayError('{0} {1}', { p0: "{1} $& $' {{secret}}", p1: '{{1 + 1}}' });
      $rootScope.$digest();
      expect(element.text()).toBe("{1} $& $' {{secret}} {{1 + 1}}");
    });

    it('should turn URLs and email addresses into links', function () {
      [
        ['http://foo/bar?baz#qux'],
        ['https://foo/bar?baz#qux'],
        ['mailto:foo_bar@baz.qux', 'mailto:foo_bar@baz.qux', 'foo_bar@baz.qux'],
        ['foo_bar@baz.qux', 'mailto:foo_bar@baz.qux', 'foo_bar@baz.qux']
      ].forEach(function (values) {
        var element = displayError('start {0}. end', { p0: values[0] });
        var links = element.find('a');

        expect(links.length).toBe(1);
        expect(links.attr('href')).toBe(values[1] || values[0]);
        expect(links.attr('target')).toBe('_blank');
        expect(links.attr('rel')).toBe('noopener noreferrer nofollow');
        expect(element.text()).toBe('start ' + (values[2] || values[0]) + '. end');
      });
    });

    it('should not turn stack traces into links', function () {
      var element = displayError('{0}', { p0: 'at foo (http://foo/bar.js:4:2)' });
      expect(element.find('a').length).toBe(0);
      expect(element.text()).toBe('at foo (http://foo/bar.js:4:2)');
    });

    it('should truncate the text of links to 60 characters', function () {
      var url = 'https://' + new Array(100).join('o');
      var link = displayError('{0}', { p0: url }).find('a');

      expect(link.attr('href')).toBe(url);
      expect(link.text()).toBe(url.slice(0, 57) + '...');
    });

    /* eslint-disable no-script-url */
    describe('with malicious parameters', function () {
      [
        '<img src=x onerror=alert(1)>',
        '<script>alert(1)</script>',
        '</pre><svg onload=alert(1)>',
        '&lt;img src=x onerror=alert(1)&gt;',
        '" onmouseover="alert(1)',
        '<div ng-init="constructor.constructor(\'alert(1)\')()"></div>',
        "{{constructor.constructor('alert(1)')()}}",
        'javascript:alert(1)',
        'JaVaScRiPt:alert(1)//foo',
        'data:text/html,<script>alert(1)</script>',
        'vbscript:msgbox(1)'
      ].forEach(function (value) {
        it('should display `' + value + '` as text', function () {
          var element = displayError('Argument {0}', { p0: value });
          $rootScope.$digest();

          expect(element.children().length).toBe(0);
          expect(element.text()).toBe('Argument ' + value);
        });
      });

      it('should only ever link to http(s) and mailto URLs', function () {
        [
          'javascript:alert(1)//https://foo.com/',
          'javascript://https://foo.com/%0aalert(1)',
          'https://foo.com/"onmouseover="alert(1)',
          "https://foo.com/'onmouseover='alert(1)",
          'https://foo.com/<img src=x onerror=alert(1)>',
          'javascript:foo@bar.com',
          'mailto:javascript:foo@bar.com',
          'https://foo.com@javascript:alert(1)'
        ].forEach(function (value) {
          var element = displayError('{0}', { p0: value });

          expect(element.text()).toBe(value.replace(/^mailto:(?=foo)/, ''));
          angular.forEach(element.children(), function (child) {
            expect(child.nodeName).toBe('A');
            expect(child.getAttribute('href')).toMatch(/^(https?:\/\/|mailto:)/);
            expect(child.children.length).toBe(0);
            expect(
              Array.from(child.attributes)
                .map(function (attribute) {
                  return attribute.name;
                })
                .sort()
            ).toEqual(['href', 'rel', 'target']);
          });
        });
      });
    });
    /* eslint-enable no-script-url */
  });
});
