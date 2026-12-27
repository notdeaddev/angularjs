describe('ngSanitize security', function () {
  beforeEach(
    module('ngSanitize', function ($sanitizeProvider, $compileProvider) {
      $sanitizeProvider.enableSvg(true);
      $compileProvider.imgSrcSanitizationTrustedUrlList(/^https:\/\/ok\.test\//);
    })
  );

  it('should sanitize SVG images as images (CVE-2025-2336)', inject(function ($sanitize) {
    ['href', 'xlink:href'].forEach(function (attr) {
      expect($sanitize('<svg><image ' + attr + '="https://evil.test/i.svg"></image></svg>')).not.toContain('evil');
      expect($sanitize('<svg><image ' + attr + '="https://ok.test/i.svg"></image></svg>')).toContain('ok.test');
    });
    expect($sanitize('<svg><a href="https://other.test/">x</a></svg>')).toContain('other.test');
  }));

  it('should only allow local references in SVG attributes', inject(function ($sanitize) {
    ['fill', 'stroke', 'marker-start', 'marker-mid', 'marker-end'].forEach(function (attr) {
      ['url(https://evil.test/#a)', 'URL( //evil.test)', 'u\\72l(//evil.test)', 'url(#a) url(//evil.test)'].forEach(
        function (value) {
          expect($sanitize('<svg><path ' + attr + '="' + value + '"></path></svg>')).not.toContain('evil');
        }
      );
      ['url(#a)', 'url(#\u00e9)', "url('#a') red", 'url(#a) rgb(1, 2, 3)', 'rgb(1, 2, 3)', '#fff', 'none'].forEach(
        function (value) {
          expect($sanitize('<svg><path ' + attr + '="' + value + '"></path></svg>')).toContain(attr + '=');
        }
      );
    });
  }));

  it('should find links in linear time (CVE-2025-4690)', inject(function (linkyFilter) {
    [new Array(60001).join('a'), 'http://' + new Array(60001).join('.')].forEach(function (text) {
      var start = Date.now();
      linkyFilter(text);
      expect(Date.now() - start).toBeLessThan(1000);
    });
    expect(linkyFilter('mailto:me+you@example.com, x@y.z')).toBe(
      '<a href="mailto:me+you@example.com">me+you@example.com</a>, <a href="mailto:x@y.z">x@y.z</a>'
    );
  }));

  it('should read the attributes in linear time', inject(function ($sanitize) {
    var html = '<b';
    for (var i = 0; i < 20000; i++) html += ' a' + i;
    var start = Date.now();
    expect($sanitize(html + ' title="x"></b>')).toBe('<b title="x"></b>');
    expect(Date.now() - start).toBeLessThan(1500);
  }));

  it('should sanitize <image src> as an image', inject(function ($sanitize) {
    expect($sanitize('<math><image src="https://evil.test/x"></image></math>')).not.toContain('evil');
  }));

  it('should find the same URLs in a `srcset` as the browser', inject(function ($sanitize) {
    [
      'https://evil.test/b',
      'https://ok.test/a 1x, https://evil.test/b 2x',
      'https://ok.test/a xyz,https://evil.test/b',
      'https://ok.test/a (,https://ok.test/ ),https://evil.test/b',
      'https://ok.test/a\f,https://evil.test/b',
      'https://ok.test/a,,&#10;https://evil.test/b',
      'https://ok.test/a,https://evil.test/b',
      ', ,https://evil.test/b 1x',
      'https://ok.test/a, javascript:alert(1)',
      // A relative URL for the browser
      'https://ok.test/a 1x,&nbsp;https://ok.test/b 2x'
    ].forEach(function (srcset) {
      expect($sanitize('<img srcset="' + srcset + '">')).toBe('<img>');
      expect($sanitize('<picture><source srcset="' + srcset + '"></picture>')).toBe('<picture><source></picture>');
      // This is parsed as an <img>, because <math> is removed
      expect($sanitize('<math><image srcset="' + srcset + '"></image></math>')).toBe('<image></image>');
    });
    expect($sanitize('<img srcset="https://ok.test/a (, https://evil.test/b">')).toBe(
      '<img srcset="https://ok.test/a">'
    );
    expect($sanitize('<img srcset=" https://ok.test/a?b,c , https://ok.test/d  2x,">')).toBe(
      '<img srcset="https://ok.test/a?b,c ,https://ok.test/d 2x">'
    );
  }));

  it('should parse a `srcset` in linear time', inject(function ($sanitize) {
    [' ', ',', '('].forEach(function (char) {
      var start = Date.now();
      $sanitize('<img srcset="https://ok.test/a ' + new Array(100001).join(char) + ' b">');
      expect(Date.now() - start).toBeLessThan(1000);
    });
  }));

  it('should not run scripts that are hidden in modern elements', function (done) {
    var IMG = '<img src=x onerror=xss()>';
    var container = window.document.createElement('div');
    window.xss = jasmine.createSpy('xss');
    window.document.body.appendChild(container);

    module(function ($compileProvider) {
      $compileProvider.imgSrcSanitizationTrustedUrlList(/^http/);
    });
    inject(function ($sanitize) {
      container.innerHTML = [
        '<details open ontoggle=xss()><summary onclick=xss()>' + IMG + '</summary></details>',
        '<video onloadstart=xss() src=x><source onerror=xss() src=x><track default onerror=xss() src=x></video>',
        '<video src="javascript:xss()" poster="javascript:xss()"></video><audio src=x onerror=xss()></audio>',
        '<table><picture><source><td><summary>' + IMG + '</table>',
        '<table><video><tr><td><style><!--</style>' + IMG + '--></video></table>',
        '<svg><title><video><style><a title="</style>' + IMG + '"></video></title></svg>',
        '<svg><source><style><a title="</style>' + IMG + '"></source></svg>',
        '<svg><desc><details><svg><source><title><a title="</title>' + IMG + '"></svg></details></desc></svg>',
        '<svg><switch><picture><track><title><a title="</title>' + IMG + '"></switch></svg>',
        '<math><mtext><table><mglyph><style><track><!--</style><img title="--&gt;' + IMG + '"></math>',
        '<math><title><summary title="</title>' + IMG + '"></summary></title></math>',
        '<noscript><video title="</noscript>' + IMG + '"></video></noscript>',
        '<picture title="</noscript></title></style></textarea>' + IMG + '">' + IMG + '</picture>'
      ]
        .map($sanitize)
        .join('');
    });

    var allowed =
      /^(a|audio|desc|details|img|picture|source|summary|svg|switch|table|tbody|td|title|tr|track|video)( (default|open|src|title))*$/;
    forEach(container.querySelectorAll('*'), function (element) {
      expect([element.localName].concat(element.getAttributeNames()).join(' ')).toMatch(allowed);
    });

    window.setTimeout(function () {
      expect(window.xss).not.toHaveBeenCalled();
      container.remove();
      delete window.xss;
      done();
    }, 200);
  });

  it('should not be fooled by the fields of a form', inject(function ($sanitize) {
    forEach(['getAttribute', 'getAttributeNames'], function (name) {
      expect($sanitize('<form title="a"><input name="' + name + '">x</form>ok')).toBe('xok');
    });
  }));
});
