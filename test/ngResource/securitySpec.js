describe('ngResource security', function () {
  beforeEach(module('ngResource'));

  it('should strip trailing slashes in linear time (CVE-2023-26117)', inject(function ($resource, $httpBackend) {
    var slashes = new Array(60001).join('/');
    $httpBackend.expect('GET', '/a' + slashes + '?').respond({});
    $httpBackend.expect('GET', '/a').respond({});

    var start = Date.now();
    $resource('/a' + slashes + '?').get();
    $resource('/a' + slashes).get();
    expect(Date.now() - start).toBeLessThan(1000);
    $httpBackend.flush();
  }));

  it('should detect query parameters in linear time', inject(function ($resource, $httpBackend) {
    $httpBackend.expect('GET', '/a%26b?x=a%26b&y=1').respond({});
    $resource('/:p?x=:p&y=:q').get({ p: 'a&b', q: 1 });

    var start = Date.now();
    $httpBackend.expect('GET', /^\/x/).respond({});
    $resource('/x' + new Array(30001).join('?') + ':p').get({ p: 1 });
    expect(Date.now() - start).toBeLessThan(1000);
    $httpBackend.flush();
  }));

  it('should not replace the prototype of a resource', inject(function ($resource, $httpBackend) {
    $httpBackend.expect('GET', '/a').respond('{"__proto__": {"polluted": 1}, "b": 2}');
    var resource = $resource('/a').get();
    $httpBackend.flush();
    expect(resource.polluted).toBeUndefined();
    expect(resource.b).toBe(2);
    expect(resource.$save).toBeDefined();
  }));
});
