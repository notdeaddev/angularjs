// Regression specs for the vulnerabilities that were published after AngularJS 1.8.3, and for related
// weaknesses that were found while fixing them. See SECURITY.md.
describe('security', function () {
  var EVIL = 'javascript:evil()'; // eslint-disable-line no-script-url
  var element;

  afterEach(function () {
    dealoc(element);
  });

  function expectFast(fn) {
    // The vulnerable versions need several seconds for the same input
    var start = Date.now();
    fn();
    expect(Date.now() - start).toBeLessThan(1000);
  }

  function repeat(str, times) {
    return new Array(times + 1).join(str);
  }

  function compile(html, scopeProps) {
    inject(function ($compile, $rootScope) {
      dealoc(element);
      extend($rootScope, scopeProps);
      // Keep a reference for `dealoc()`, even if linking throws
      element = jqLite(html);
      element = $compile(element)($rootScope);
      $rootScope.$digest();
    });
    return element;
  }

  function expectBlocked(html, value) {
    expect(function () {
      compile(html, { x: value });
    }).toThrowMinErr('$interpolate', 'interr', /\$sce:insecurl/);
  }

  function onlyTrustImagesFrom(regexp) {
    module(function ($compileProvider) {
      $compileProvider.imgSrcSanitizationTrustedUrlList(regexp);
    });
  }

  describe('attribute contexts', function () {
    it('should sanitize the `href` of <area> (CVE-2026-155758)', function () {
      forEach(['href="{{x}}"', 'href="{{::x}}"', 'ng-href="{{x}}"', 'ng-attr-href="{{x}}"'], function (attr) {
        compile('<map><area ' + attr + '></map>', { x: EVIL });
        expect(element.find('area').attr('href')).toBe('unsafe:' + EVIL);
        compile('<map><area ' + attr + '></map>', { x: 'http://example.com/' });
        expect(element.find('area').attr('href')).toBe('http://example.com/');
      });
    });

    it('should sanitize the `href` of SVG <image> as an image (CVE-2025-0716)', function () {
      onlyTrustImagesFrom(/^https:\/\/ok\.test\//);
      forEach(['href', 'ng-attr-href', 'xlink:href'], function (attr) {
        var name = attr.replace('ng-attr-', '');
        compile('<svg><image ' + attr + '="{{x}}"></image></svg>', { x: 'https://evil.test/i.svg' });
        expect(element[0].firstChild.getAttribute(name)).toBe('unsafe:https://evil.test/i.svg');
        compile('<svg><image ' + attr + '="{{x}}"></image></svg>', { x: 'https://ok.test/i.svg' });
        expect(element[0].firstChild.getAttribute(name)).toBe('https://ok.test/i.svg');
      });
      compile('<svg><image ng-href="{{x}}"></image></svg>', { x: 'https://evil.test/i.svg' });
      expect(element[0].firstChild.getAttribute('xlink:href')).toBe('unsafe:https://evil.test/i.svg');
    });

    it('should sanitize `video[poster]` and `background` as images', function () {
      onlyTrustImagesFrom(/^https:\/\/ok\.test\//);
      compile('<video poster="{{x}}"></video>', { x: 'https://evil.test/x' });
      expect(element.attr('poster')).toBe('unsafe:https://evil.test/x');
      compile('<table background="{{x}}"></table>', { x: 'https://evil.test/x' });
      expect(element.attr('background')).toBe('unsafe:https://evil.test/x');
    });

    it('should sanitize the `href` of SVG <use> and <feImage>, and of MathML elements', function () {
      forEach(
        [
          '<svg><use href="{{x}}"></use></svg>',
          '<svg><feImage href="{{x}}"></feImage></svg>',
          '<math><mrow href="{{x}}"></mrow></math>'
        ],
        function (html) {
          compile(html, { x: EVIL });
          expect(element[0].firstChild.getAttribute('href')).toBe('unsafe:' + EVIL);
        }
      );
      compile('<svg><use href="#{{x}}"></use></svg>', { x: 'icon' });
      expect(element[0].firstChild.getAttribute('href')).toBe('#icon');
    });

    it('should not be fooled by namespace prefixes', inject(function ($compile, $rootScope) {
      $rootScope.x = EVIL;
      forEach({ 'svg:a': 'http://www.w3.org/2000/svg', 'h:a': 'http://www.w3.org/1999/xhtml' }, function (ns, name) {
        var node = document.createElementNS(ns, name);
        node.setAttribute('ng-attr-href', '{{x}}');
        element = $compile(jqLite('<div></div>').append(node))($rootScope);
        $rootScope.$digest();
        expect(node.getAttribute('href')).toBe('unsafe:' + EVIL);
        dealoc(element);
      });
    }));

    it('should not be fooled by the fields of a form', function () {
      expectBlocked('<div><form action="{{x}}"><input name="localName"></form></div>', EVIL);
    });

    it('should sanitize image properties as images', function () {
      compile('<div><input type="image" ng-prop-src="x"></div>', { x: 'data:image/png,a' });
      expect(element.find('input').prop('src')).toBe('data:image/png,a');
    });

    it('should require trusted values for the text of <script>', function () {
      forEach(['text', 'text_content', 'inner_text'], function (prop) {
        expect(function () {
          compile('<div><script ng-prop-' + prop + '="x"></script></div>', { x: 'evil()' });
        }).toThrowMinErr('$sce', 'unsafe');
      });
    });

    it('should require trusted resource URLs for attributes that load code or documents', function () {
      forEach(
        [
          '<svg><script ng-attr-href="{{x}}"></script></svg>',
          '<link ng-href="{{x}}">',
          '<base ng-href="{{x}}">',
          '<object data="{{x}}"></object>',
          '<object codebase="{{x}}"></object>'
        ],
        function (html) {
          expectBlocked(html, 'https://evil.test/x');
        }
      );
    });

    it('should not touch `href`, `data` and `background` of other elements', function () {
      compile('<my-el href="{{x}}" data="{{x}}" background="{{x}}"></my-el>', { x: EVIL });
      expect(element.attr('href')).toBe(EVIL);
      expect(element.attr('data')).toBe(EVIL);
      expect(element.attr('background')).toBe(EVIL);
    });

    it('should not allow to change a link through an SVG animation', function () {
      forEach(
        [
          '<animate attributeName="href" values="{{x}}"></animate>',
          '<animate attributeName=" XLINK:href" ng-attr-to="{{x}}"></animate>',
          '<set attributeName="href" to="{{x}}"></set>',
          '<animate attributeName="{{x}}" to="javascript:evil()"></animate>'
        ],
        function (html) {
          expect(function () {
            compile('<svg><a>' + html + '</a></svg>', { x: EVIL });
          }).toThrowMinErr('$compile', 'svganim');
        }
      );
      compile('<svg><animate attributeName="x" values="{{x}}"></animate></svg>', { x: '1;2' });
      expect(element[0].firstChild.getAttribute('values')).toBe('1;2');
    });
  });

  describe('directives with `replace: true`', function () {
    var observed;

    beforeEach(
      module(function ($compileProvider) {
        $compileProvider.directive(
          'lazyImage',
          valueFn({
            transclude: 'element',
            link: function (scope, element, attr) {
              attr.$observe('src', function (value) {
                observed.push(value);
              });
            }
          })
        );
        forEach({ myLink: '<a>go</a>', myFrame: '<iframe></iframe>', myForm: '<form></form>' }, function (tpl, name) {
          $compileProvider.directive(name, valueFn({ replace: true, template: tpl }));
          $compileProvider.directive(name + 'Url', valueFn({ replace: true, templateUrl: name + '.html' }));
        });
        $compileProvider.directive('mySource', valueFn({ replace: true, template: '<source>' }));
        $compileProvider.directive('myLinkElement', valueFn({ replace: true, template: '<link>' }));
        $compileProvider.directive(
          'addTarget',
          valueFn({ replace: true, templateNamespace: 'svg', template: '<set attributeName="href"></set>' })
        );
        $compileProvider.directive(
          'mySet',
          valueFn({ replace: true, templateNamespace: 'svg', template: '<set></set>' })
        );
      })
    );

    beforeEach(inject(function ($templateCache) {
      $templateCache.put('myLink.html', '<a>go</a>');
    }));

    it('should keep the context for the comment of `transclude: "element"`', function () {
      var url = 'https://cdn.test/a.png';
      observed = [];
      compile('<div><img src="{{x}}" lazy-image></div>', { x: url });
      expect(observed).toEqual([url]);
      inject(function ($rootScope) {
        $rootScope.$apply('x = "' + EVIL + '"');
      });
      expect(observed).toEqual([url, 'unsafe:' + EVIL]);
    });

    it('should use the context of the new element for attributes', function () {
      forEach(['my-link', 'my-link-url'], function (name) {
        forEach(['href="{{x}}"', 'ng-href="{{x}}"', 'ng-attr-href="{{x}}"'], function (attr) {
          compile('<div><' + name + ' ' + attr + '></' + name + '></div>', { x: EVIL });
          expect(element.find('a').attr('href')).toBe('unsafe:' + EVIL);
        });
      });
      expectBlocked('<div><my-form action="{{x}}"></my-form></div>', 'https://evil.test/x');
    });

    it('should use the context of the new element for properties', function () {
      compile('<div><my-link ng-prop-href="x"></my-link></div>', { x: EVIL });
      expect(element.find('a').prop('href')).toBe('unsafe:' + EVIL);

      forEach({ src: 'insecurl', srcdoc: 'unsafe' }, function (code, prop) {
        expect(function () {
          compile('<div><my-frame ng-prop-' + prop + '="x"></my-frame></div>', { x: EVIL });
        }).toThrowMinErr('$sce', code);
      });
    });

    it('should keep an interpolated `srcset`', function () {
      forEach({ 'my-source': 'srcset', 'my-link-element': 'imagesrcset' }, function (attr, name) {
        compile('<div><' + name + ' ' + attr + '="{{x}}"></' + name + '></div>', { x: 'https://ok.test/a' });
        expect(element[0].firstChild.getAttribute(attr)).toBe('https://ok.test/a');
      });
    });

    it('should not allow a directive to add the target of an SVG animation', function () {
      expect(function () {
        compile('<svg><set to="{{x}}" add-target></set></svg>', { x: EVIL });
      }).toThrowMinErr('$compile', 'svganim');
    });

    it('should not allow to change a link through an SVG animation', function () {
      expect(function () {
        compile('<svg><my-set attributeName="href" to="{{x}}"></my-set></svg>', { x: EVIL });
      }).toThrowMinErr('$compile', 'svganim');
    });

    it('should keep constant `ng-attr-*` values', function () {
      compile('<div><my-link ng-attr-title="constant"></my-link></div>');
      expect(element.find('a').attr('title')).toBe('constant');
    });
  });

  describe('srcset', function () {
    beforeEach(function () {
      onlyTrustImagesFrom(/^https:\/\/ok\.test\//);
    });

    it('should sanitize the `srcset` of <source> (CVE-2024-8373)', function () {
      forEach(['srcset', 'ng-srcset', 'ng-attr-srcset'], function (attr) {
        compile('<picture><source ' + attr + '="{{x}}"></picture>', { x: 'https://evil.test/x 2x' });
        expect(element.find('source').attr('srcset')).toBe('unsafe:https://evil.test/x 2x');
      });
    });

    it('should find the same URLs as the browser (CVE-2024-8372)', function () {
      forEach(
        {
          'https://ok.test/a xyz,https://evil.test/b': 'https://ok.test/a xyz,unsafe:https://evil.test/b',
          'https://ok.test/a 1.5x,https://evil.test/b': 'https://ok.test/a 1.5x,unsafe:https://evil.test/b',
          'https://ok.test/a 1e0x,https://evil.test/b 2x': 'https://ok.test/a 1e0x,unsafe:https://evil.test/b 2x',
          'https://ok.test/a 1x 2w,https://evil.test/b': 'https://ok.test/a 1x 2w,unsafe:https://evil.test/b',
          'https://ok.test/a (,https://ok.test/ ),https://evil.test/b': 'https://ok.test/a ,unsafe:https://evil.test/b',
          'https://ok.test/a (, https://evil.test/b': 'https://ok.test/a',
          'https://ok.test/a\fx,https://evil.test/b': 'https://ok.test/a x,unsafe:https://evil.test/b',
          ', ,https://evil.test/b 1x': 'unsafe:https://evil.test/b 1x',
          'https://ok.test/a,, https://evil.test/b': 'https://ok.test/a ,unsafe:https://evil.test/b'
        },
        function (expected, value) {
          compile('<img ng-srcset="{{x}}">', { x: value });
          expect(element.attr('srcset')).toBe(expected);
          compile('<img ng-prop-srcset="x">', { x: value });
          expect(element.prop('srcset')).toBe(expected);
        }
      );
    });

    it('should sanitize the `imagesrcset` of <link>', function () {
      compile('<div><link imagesrcset="{{x}}"></div>', { x: 'https://ok.test/a 1x, https://evil.test/b 2x' });
      expect(element.find('link').attr('imagesrcset')).toBe('https://ok.test/a 1x,unsafe:https://evil.test/b 2x');
    });

    it('should not let a rejected URL change how the rest is parsed', function () {
      forEach(['\u00a0', '\u0001', '\u000b', ',\u00a0'], function (chars) {
        compile('<div><img srcset="{{x}}"></div>', {
          x: 'https://evil.test/a,' + chars + ' https://evil.test/b 2x'
        });
        expect(element.find('img').attr('srcset')).toMatch(/^unsafe:https:\/\/evil\.test\/a,*%2C /);
      });
    });

    it('should not split a single URL that contains commas', function () {
      forEach(['https://ok.test/a;base64,iVBORw0KGgo=', 'https://ok.test/w_400,h_300/a.jpg'], function (url) {
        compile('<div><img srcset="{{x}}"><source srcset="{{x}}"></div>', { x: url + ',' });
        expect(element.find('img').attr('srcset')).toBe(url);
        expect(element.find('source').attr('srcset')).toBe(url);
      });
    });

    it('should sanitize the `imageSrcset` property of <link>', function () {
      compile('<div><link ng-prop-image_srcset="x"></div>', { x: 'https://ok.test/a 1x, https://evil.test/b 2x' });
      expect(element.find('link').prop('imageSrcset')).toBe('https://ok.test/a 1x,unsafe:https://evil.test/b 2x');
    });

    it('should be parsed in linear time (CVE-2024-21490)', function () {
      forEach([repeat(' ', 100000) + 'b', repeat(',', 100000) + ' b', repeat('(', 100000)], function (value) {
        expectFast(function () {
          compile('<img ng-srcset="{{x}}">', { x: 'https://ok.test/a ' + value });
        });
      });
    });
  });

  describe('$sce', function () {
    function isTrusted(lists, url) {
      var trusted;
      module(function ($sceDelegateProvider) {
        $sceDelegateProvider.trustedResourceUrlList(lists.trusted);
        $sceDelegateProvider.bannedResourceUrlList(lists.banned || []);
      });
      inject(function ($sce) {
        trusted = function (url) {
          try {
            return $sce.getTrustedResourceUrl(url) === url;
          } catch (e) {
            return false;
          }
        };
      });
      return trusted;
    }

    it('should anchor all alternatives of a RegExp (CVE-2026-11998)', function () {
      var trusted = isTrusted({ trusted: [/https:\/\/b\.com\/.*|https:\/\/g\.com\/.*/] });
      expect(trusted('https://b.com/x')).toBe(true);
      expect(trusted('https://g.com/x')).toBe(true);
      expect(trusted('https://evil.com/s.js#https://g.com/')).toBe(false);
      expect(trusted('xhttps://b.com/x')).toBe(false);
    });

    it('should ignore credentials in URLs (CVE-2026-155759)', function () {
      var trusted = isTrusted({
        trusted: [
          'https://myapp-*.example.com/**',
          'https://example.com:*/**',
          'https://cdn.com/*/x',
          /https:\/\/r\.com.*/
        ]
      });
      expect(trusted('https://myapp-x.example.com/a@b#c')).toBe(true);
      expect(trusted('https://myapp-x@evil.example.com/')).toBe(false);
      expect(trusted('https://example.com:81/x')).toBe(true);
      expect(trusted('https://example.com:x@evil/')).toBe(false);
      expect(trusted('https://cdn.com/@scope/x')).toBe(true);
      expect(trusted('https://r.com/x')).toBe(true);
      expect(trusted('https://r.com@evil/')).toBe(false);
    });

    it('should not allow to bypass the banned URLs with credentials', function () {
      var trusted = isTrusted({ trusted: ['https://**'], banned: ['https://*.evil.com/**'] });
      expect(trusted('https://ok.com/')).toBe(true);
      expect(trusted('https://b.evil.com/x')).toBe(false);
      expect(trusted('https://u@b.evil.com/x')).toBe(false);
      expect(trusted('https://u:p@b.evil.com/x')).toBe(false);
    });

    it('should not let a wildcard match the scheme of URLs that contain code', function () {
      var trusted = isTrusted({ trusted: ['*://a.com/**', '**://b.com/**', '**c.com/**', 'data:text/css,**'] });
      forEach(['a.com', 'b.com', 'c.com'], function (host) {
        expect(trusted('https://' + host + '/x')).toBe(true);
        forEach(['javascript', 'data'], function (scheme) {
          expect(trusted(scheme + '://' + host + '/%0aalert(1)')).toBe(false);
        });
      });
      expect(trusted('data:text/css,a')).toBe(true);
    });

    it('should let `**` match everything', function () {
      expect(isTrusted({ trusted: ['**'] })('data:text/css,a')).toBe(true);
    });

    it('should ignore the trailing dot of a host name', function () {
      var trusted = isTrusted({ trusted: ['**'], banned: ['https://evil.com/**', 'https://evil.com:8443/**'] });
      expect(trusted('https://evil.com./x')).toBe(false);
      expect(trusted('https://evil.com.:8443/x')).toBe(false);
      expect(trusted('https://ok.com./x')).toBe(true);
    });

    it('should match strings with wildcards like before', function () {
      var trusted = isTrusted({ trusted: ['https://a.com/**/x*y**.js', 'https://b.com/?*=(1)'] });
      expect(trusted('https://a.com/1/2/x-y.z/3.js')).toBe(true);
      expect(trusted('https://a.com//xy.js')).toBe(true);
      expect(trusted('https://a.com/1/x.y.js')).toBe(false);
      expect(trusted('https://a.com/1/xy.jsx')).toBe(false);
      expect(trusted('https://b.com/?a=(1)')).toBe(true);
      expect(trusted('https://b.com/xa=(1)')).toBe(false);
    });

    it('should accept the lists that it returns', function () {
      module(function ($sceDelegateProvider) {
        $sceDelegateProvider.trustedResourceUrlList(['self', 'https://a.com/*', /https:\/\/b\.com\/.*/]);
        $sceDelegateProvider.trustedResourceUrlList($sceDelegateProvider.trustedResourceUrlList());
      });
      inject(function ($sce) {
        expect($sce.getTrustedResourceUrl('https://a.com/x')).toBe('https://a.com/x');
        expect($sce.getTrustedResourceUrl('https://b.com/x')).toBe('https://b.com/x');
      });
    });

    it('should match strings with several wildcards in linear time (CVE-2026-133441)', function () {
      var trusted = isTrusted({ trusted: ['https://a.com/*-*-*.js', 'https://a.com/**/x/**.js'] });
      expectFast(function () {
        expect(trusted('https://a.com/' + repeat('-', 4000))).toBe(false);
        expect(trusted('https://a.com/' + repeat('/x', 4000))).toBe(false);
      });
    });
  });

  describe('denial of service', function () {
    it('should copy a RegExp in linear time (CVE-2023-26116)', function () {
      var regexp = new RegExp(repeat('/', 60000), 'gi');
      expectFast(function () {
        expect(copy(regexp).toString()).toBe(regexp.toString());
      });
      expect(copy(/a\/b/).flags).toBe('');
    });

    it('should validate URLs in linear time (CVE-2023-26118)', inject(function ($compile, $rootScope) {
      compile('<form name="form"><input type="url" name="url" ng-model="x"></form>', {
        x: 'http://' + repeat('/', 60000) + ' '
      });
      expectFast(function () {
        $rootScope.x = 'http:' + repeat('/', 60000);
        $rootScope.$digest();
      });
      expect($rootScope.form.url.$valid).toBe(false);
    }));

    it('should format currencies in linear time (CVE-2022-25844)', inject(function ($filter, $locale) {
      var pattern = $locale.NUMBER_FORMATS.PATTERNS[1];
      var posPre = pattern.posPre;
      try {
        pattern.posPre = 'a' + repeat(' ', 60000) + 'b';
        expectFast(function () {
          expect($filter('currency')(1, '')).toBe(pattern.posPre + '1.00');
        });
        pattern.posPre = ' x \u00A4 \u00A0';
        expect($filter('currency')(1, '')).toBe(' x1.00');
        expect($filter('currency')(1, '€')).toBe(' x € \u00A01.00');
      } finally {
        pattern.posPre = posPre;
      }
    }));

    it('should copy and stringify many objects in linear time', function () {
      var objects = [];
      for (var i = 0; i < 200000; i++) objects.push({});
      expectFast(function () {
        expect(copy(objects).length).toBe(objects.length);
      });
    });

    it('should limit the fraction size of numbers', inject(function ($filter) {
      expectFast(function () {
        expect($filter('number')(1, 1e8)).toBe('1.' + repeat('0', 100));
        expect($filter('currency')(1, '$', '1e8')).toBe('$1.' + repeat('0', 100));
      });
    }));

    it('should split date formats in linear time', inject(function ($filter) {
      expectFast(function () {
        expect($filter('date')(new Date(2020, 1, 1), repeat('y-', 60000))).toBe(repeat('2020-', 60000));
      });
      expect($filter('date')(new Date(2020, 1, 1), "'y'''yy'''")).toBe("y'20'");
    }));
  });

  describe('prototype pollution', function () {
    var initialNoUnsafeEval;

    beforeEach(function () {
      initialNoUnsafeEval = csp().noUnsafeEval;
    });

    afterEach(function () {
      csp().noUnsafeEval = initialNoUnsafeEval;
      delete Object.prototype.polluted;
    });

    forEach([true, false], function (noUnsafeEval) {
      it('should not be possible through data-driven keys in assignments (CSP: ' + noUnsafeEval + ')', function () {
        csp().noUnsafeEval = noUnsafeEval;
        inject(function ($parse, $rootScope) {
          var scope = $rootScope.$new();
          extend(scope, { data: {}, fn: noop, p: '__proto__', q: 'prototype', c: 'constructor' });

          expect(function () {
            $parse('data[p].polluted').assign(scope, 1);
          }).toThrowMinErr('$parse', 'protokey');
          expect(function () {
            scope.$eval('data[[p]].polluted = 1 ');
          }).toThrowMinErr('$parse', 'protokey');
          expect(function () {
            scope.$eval('data[c][q].polluted = 1');
          }).toThrowMinErr('$parse', 'protokey');
          expect(function () {
            scope.$eval('data.constructor[q].polluted = 1');
          }).toThrowMinErr('$parse', 'protokey');
          forEach(
            [
              '(data?.[p]).polluted',
              '(data?.__proto__).polluted',
              '(data?.constructor)[q].polluted',
              '(data?.[c]?.[q]).polluted',
              '(undef ?? data[p]).polluted',
              '(data[p] ?? data)[`polluted`]',
              'data[`__proto__`].polluted',
              'data[`__${"proto"}__`].polluted',
              'data[`${c}`][`${q}`].polluted'
            ],
            function (left) {
              expect(function () {
                scope.$eval(left + ' = 1');
              }).toThrowMinErr('$parse', 'protokey');
              expect(function () {
                $parse(left).assign(scope, 1);
              }).toThrowMinErr('$parse', 'protokey');
            }
          );
          forEach(['data?.[p].polluted', 'data?.__proto__.polluted', 'data?.constructor'], function (left) {
            expect(function () {
              scope.$eval(left + ' = 1');
            }).toThrowMinErr('$parse', 'lval');
            expect($parse(left).assign).toBeUndefined();
          });
          expect({}.polluted).toBeUndefined();

          scope.$eval('data[c + "s"][q].x = 1');
          expect(scope.data.constructors.prototype.x).toBe(1);
          scope.$eval('data[c] = "McLaren"');
          expect(scope.data.constructor).toBe('McLaren');
        });
      });
    });

    it('should not be possible through other expressions or shared functions', inject(function ($rootScope) {
      var scope = extend($rootScope.$new(), { data: {}, name: '', p: '__proto__', c: 'constructor', t: 'toString' });
      forEach(
        [
          '(data[p] || data)["polluted"] = 1',
          '(true ? data[p] : data)[k] = 1',
          '[data[p]][0][k] = 1',
          'data[t][k] = 1',
          'name[c][k] = 1',
          '(data[p] || data).polluted = 1',
          '(data[p] || data).polluted.x = 1',
          '(data[c] || data)[k] = 1',
          '(data[t] || data)[k] = 1'
        ],
        function (expression) {
          scope.k = 'polluted';
          expect(function () {
            scope.$eval(expression);
          }).toThrowMinErr('$parse', 'protokey');
        }
      );
      expect({}.polluted).toBeUndefined();
      expect({}.toString.polluted).toBeUndefined();
      expect(Object.polluted).toBeUndefined();
      scope.fn = noop;
      scope.$eval('fn.busy = 1');
      delete noop.busy;
      scope.$eval('this[k] = 1');
      expect(scope.polluted).toBe(1);
    }));

    it('should not be possible through the name of a control', function () {
      expect(function () {
        compile('<form><input name="{{n}}" ng-model="a"></form>', { n: '__proto__' });
      }).toThrowMinErr('ng', 'badname');
    });

    it('should not replace prototypes in `copy()`, `extend()` and `merge()`', function () {
      var source = JSON.parse('{"a": {"__proto__": {"polluted": 1}, "b": 2}, "__proto__": {"polluted": 1}}');
      forEach([copy(source), copy(source, {}), extend({}, source), merge({}, source)], function (result) {
        expect(result.polluted).toBeUndefined();
        expect(result.a.b).toBe(2);
      });
      expect(shallowCopy(source).polluted).toBeUndefined();
      expect(copy(source).a.polluted).toBeUndefined();
      expect(merge({}, source).a.polluted).toBeUndefined();
    });
  });

  describe('form names', function () {
    it('should not run code from interpolated names', function () {
      forEach([true, false], function (isInitial) {
        forEach({ 'form_{{x}}': 'a[run()]', '{{x}}': 'run().a' }, function (payload, name) {
          var run = jasmine.createSpy('run').and.returnValue({});
          compile('<div ng-form name="' + name + '"></div>', { run: run, form_a: {}, x: isInitial ? payload : 'b' });
          element.scope().$apply(function (scope) {
            scope.x = payload;
          });
          expect(run).not.toHaveBeenCalled();
        });
      });
    });

    it('should not change prototypes and shared functions', function () {
      forEach(
        ['this["\u2028"].constructor.prototype.polluted', 'toString.polluted', 'a.__proto__.polluted'],
        function (x) {
          compile('<div><div ng-form name="{{x}}"></div></div>', { x: x, a: {} });
        }
      );
      expect({}.polluted).toBeUndefined();
      expect({}.toString.polluted).toBeUndefined();
    });

    it('should publish forms with interpolated paths', function () {
      compile('<div ng-form name="forms[\'{{x}}\'].f"></div>', { x: 'a-1', forms: { 'a-1': {} } });
      expect(element.scope().forms['a-1'].f).toBe(element.controller('form'));
    });
  });
});
