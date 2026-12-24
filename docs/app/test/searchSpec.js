'use strict';

describe('docsSearch', function () {
  beforeEach(
    module('search', function ($provide) {
      $provide.value('NG_PAGES', {
        repeat: { name: 'ngRepeat' },
        http: { name: '$http' },
        backend: { name: '$httpBackend' },
        guide: { name: 'Data' }
      });
    })
  );

  function search(q) {
    var names;
    inject(function (docsSearch, $httpBackend) {
      $httpBackend.whenGET('js/search-data.json').respond([
        { path: 'guide', titleWords: 'Data', members: '', keywords: 'http ngrepeat template' },
        { path: 'backend', titleWords: '$httpBackend', members: 'expectget', keywords: 'mock' },
        { path: 'http', titleWords: '$http', members: 'get post', keywords: 'request template' },
        { path: 'repeat', titleWords: 'ngRepeat repeat', members: '', keywords: 'loop template' }
      ]);
      docsSearch(q).then(function (pages) {
        names = pages.map(function (page) {
          return page.name;
        });
      });
      $httpBackend.flush();
    });
    return names;
  }

  it('should put the best matches first', function () {
    expect(search('$http')).toEqual(['$http', '$httpBackend', 'Data']);
  });

  it('should match the beginning of words, whatever the case', function () {
    expect(search('NGREP')).toEqual(['ngRepeat', 'Data']);
  });

  it('should only return pages that match all the words', function () {
    expect(search('http request')).toEqual(['$http']);
  });

  it('should return nothing if there is no match', function () {
    expect(search('foo')).toEqual([]);
  });

  it('should return nothing if there are no words in the query', function () {
    expect(search('$ ')).toEqual([]);
  });
});
