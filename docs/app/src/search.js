'use strict';

angular
  .module('search', [])

  .controller('DocsSearchCtrl', [
    '$scope',
    '$location',
    'docsSearch',
    function ($scope, $location, docsSearch) {
      var MIN_SEARCH_LENGTH = 2;
      // Make sure the areas are always in the same order
      var AREAS = [
        { id: 'api', name: 'API', limit: 40 },
        { id: 'guide', name: 'Guide', limit: 14 },
        { id: 'tutorial', name: 'Tutorial', limit: 14 },
        { id: 'error', name: 'Errors', limit: 14 },
        { id: 'misc', name: 'Misc', limit: 14 }
      ];

      $scope.search = function (q) {
        if (!q || q.length < MIN_SEARCH_LENGTH) {
          $scope.results = null;
          return;
        }

        docsSearch(q).then(function (hits) {
          if ($scope.q !== q) return; // The query has changed in the meantime

          $scope.bestMatch = hits[0];
          $scope.results = AREAS.map(function (area) {
            return {
              id: area.id,
              name: area.name,
              pages: hits
                .filter(function (page) {
                  return page.area === area.id;
                })
                .slice(0, area.limit)
            };
          }).filter(function (group) {
            return group.pages.length > 0;
          });
        });
      };

      $scope.submit = function () {
        if ($scope.results && $scope.bestMatch) {
          $location.url($scope.bestMatch.path);
          $scope.hideResults();
        }
      };

      $scope.hideResults = function () {
        $scope.results = null;
        $scope.q = '';
      };

      $scope.handleResultClicked = function ($event) {
        if ($event.which === 1 && !$event.ctrlKey && !$event.metaKey) {
          $scope.hideResults();
        }
      };
    }
  ])

  .controller('Error404SearchCtrl', [
    '$scope',
    '$location',
    'docsSearch',
    function ($scope, $location, docsSearch) {
      var lastWord = $location
        .path()
        .replace(/(\.html)?\/?$/, '')
        .split(/[/.:]/)
        .pop();

      // In case of a typo, look for pages that start the same way
      (function suggest(word) {
        docsSearch(word).then(function (pages) {
          if (!pages.length && word.length > 3) {
            suggest(word.slice(0, -1));
          } else {
            $scope.pages = pages.slice(0, 10);
          }
        });
      })(lastWord);
    }
  ])

  // Resolve with the pages that match every word of the query, best match first
  .factory('docsSearch', [
    '$http',
    'NG_PAGES',
    function ($http, NG_PAGES) {
      var FIELDS = [
        { name: 'titleWords', weight: 50 },
        { name: 'members', weight: 40 },
        { name: 'keywords', weight: 20 }
      ];
      var indexPromise;

      function toWords(text) {
        return text.toLowerCase().match(/[a-z0-9_]+/g) || [];
      }

      function getIndex() {
        // Only load the (large) index when it is needed
        indexPromise =
          indexPromise ||
          $http.get('js/search-data.json').then(function (response) {
            return response.data.map(function (entry) {
              return {
                page: NG_PAGES[entry.path],
                fields: FIELDS.map(function (field) {
                  return toWords(entry[field.name]);
                })
              };
            });
          });
        return indexPromise;
      }

      function scoreTerm(entry, term) {
        return FIELDS.reduce(function (best, field, i) {
          return entry.fields[i].reduce(function (best, word) {
            var closeness =
              word === term ? 2 : word.indexOf(term) === 0 ? 1 : i === 0 && word.indexOf(term) > 0 ? 0.5 : 0;
            return Math.max(best, closeness * field.weight);
          }, best);
        }, 0);
      }

      return function docsSearch(q) {
        var terms = toWords(q);

        return getIndex().then(function (index) {
          return index
            .map(function (entry) {
              var scores = terms.map(function (term) {
                return scoreTerm(entry, term);
              });
              var matches = scores.length && Math.min.apply(null, scores) > 0;
              var sum = function (a, b) {
                return a + b;
              };
              return { page: entry.page, score: matches ? scores.reduce(sum) : 0 };
            })
            .filter(function (hit) {
              return hit.score > 0;
            })
            .sort(function (a, b) {
              return b.score - a.score || a.page.name.length - b.page.name.length;
            })
            .map(function (hit) {
              return hit.page;
            });
        });
      };
    }
  ])

  .directive('docsSearchInput', [
    '$document',
    function ($document) {
      return function (scope, element) {
        $document.on('keydown', function (event) {
          var isTyping = /^(input|textarea|select)$/i.test(event.target.tagName) || event.target.isContentEditable;
          if (event.key === '/' && !isTyping && !event.ctrlKey && !event.metaKey && !event.altKey) {
            event.preventDefault();
            element[0].focus();
          }
        });

        // Also close the results when the focus is on one of them
        element.parent().on('keydown', function (event) {
          if (event.key === 'Escape') {
            event.preventDefault();
            element[0].focus();
            scope.$apply('hideResults()');
          }
        });
      };
    }
  ]);
