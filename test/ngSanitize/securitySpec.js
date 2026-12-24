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

  it('should not be fooled by the fields of a form', inject(function ($sanitize) {
    forEach(['getAttribute', 'getAttributeNames'], function (name) {
      expect($sanitize('<form title="a"><input name="' + name + '">x</form>ok')).toBe('xok');
    });
  }));
});
