describe('ngRoute security', function () {
  /* global routeToRegExp: false */
  var PARTS = ['-', '/', 'x', 'X', '/x/', 'a', 'f/', 'F/', '.', '?', '#', '\n', '\u017f', 'k'];

  it('should match in linear time', function () {
    var start = Date.now();
    [
      ['/:y-:m-:d', new Array(8001).join('-') + '/z'],
      ['/:y-:m-:d/?', new Array(8001).join('-') + '/z'],
      ['/:a*/x/:b*', new Array(8001).join('/x') + '\n']
    ].forEach(function (test) {
      expect(routeToRegExp(test[0], {}).$$exec('/' + test[1])).toBe(null);
    });
    expect(
      routeToRegExp('/f/:p*', { ignoreTrailingSlashes: true }).$$exec('/f/a' + new Array(8001).join('/') + '\n')
    ).toBe(null);
    expect(Date.now() - start).toBeLessThan(1000);
  });

  it('should return the same matches as the regular expression', function () {
    // A simple generator, so that failures are reproducible
    var seed = 1;
    function random(max) {
      seed = (seed * 16807) % 2147483647;
      return seed % max;
    }

    var matches = 0;
    [
      '/:y-:m-:d',
      '/:a*/x/:b*',
      '/f/:id?',
      '/f/:p*?',
      '/:a/:b?/x',
      '/:a.:e',
      '/f/:p*',
      '/x/',
      '/a+/?',
      '/',
      '/:y-:m/?',
      'x?/:a?/?',
      '/:a??'
    ].forEach(function (path) {
      [{}, { ignoreTrailingSlashes: true }, { caseInsensitiveMatch: true }].forEach(function (opts) {
        var route = routeToRegExp(path, opts);
        for (var i = 0; i < 2000; i++) {
          var url = '/';
          for (var j = random(8); j > 0; j--) url += PARTS[random(PARTS.length)];
          var expected = route.regexp.exec(url);
          var actual = route.$$exec(url);
          if (expected) matches++;
          if (JSON.stringify(actual && [].slice.call(actual, 1)) !== JSON.stringify(expected && expected.slice(1))) {
            fail(path + ' ' + JSON.stringify([opts, url, actual, expected]));
            return;
          }
        }
      });
    });
    expect(matches).toBeGreaterThan(1000);
  });
});
