'use strict';

angular
  .module('DocsController', ['docsData'])

  // Find the page that is shown for a given `$location.path()`
  .factory('getPage', [
    'NG_PAGES',
    function (NG_PAGES) {
      return function getPage(path) {
        path = path.replace(/^\/?(.+?)(\/index)?(\.html)?\/?$/, '$1');
        return NG_PAGES.hasOwnProperty(path) ? NG_PAGES[path] : undefined;
      };
    }
  ])

  .value('getPartialPath', function getPartialPath(page) {
    return page ? 'partials/' + page.path + '.html' : 'Error404.html';
  })

  // The content of the page has been rendered into the HTML at build time. Hand it over to `ngInclude`, which would
  // otherwise request the very same content again.
  .run([
    '$document',
    '$location',
    '$templateCache',
    '$window',
    'getPage',
    'getPartialPath',
    function ($document, $location, $templateCache, $window, getPage, getPartialPath) {
      var content = angular.element($document[0].getElementById('content'));
      var page = getPage($location.path());

      // This is 404.html, but there is a page for e.g. `/foo/index/`
      if (page && $document[0].querySelector('meta[name=robots]')) {
        $window.location.replace(page.path + $window.location.search + $window.location.hash);
        page = undefined;
      }

      if (content.length) {
        $templateCache.put(getPartialPath(page), content.html());
        content.empty();
      }
    }
  ])

  .controller('DocsController', [
    '$scope',
    '$location',
    '$window',
    '$document',
    '$anchorScroll',
    'getPage',
    'getPartialPath',
    'NG_NAVIGATION',
    'CURRENT_NG_VERSION',
    'NG_PAGES',
    function (
      $scope,
      $location,
      $window,
      $document,
      $anchorScroll,
      getPage,
      getPartialPath,
      NG_NAVIGATION,
      CURRENT_NG_VERSION,
      NG_PAGES
    ) {
      var document = $document[0];
      var initialPath = $location.path();
      var isFirstPage = true;
      var isLandingPage = !!document.querySelector('.landing');

      $scope.version = CURRENT_NG_VERSION.full + ' ' + CURRENT_NG_VERSION.codeName;
      $scope.loading = false;
      $scope.loadingError = false;

      $scope.navClass = function (navItem) {
        return {
          current: !!$scope.currentPage && $scope.currentPage.path === navItem.href,
          'nav-index-section': navItem.type === 'section'
        };
      };

      $scope.focusMain = function (event) {
        event.preventDefault();
        document.getElementById('main').focus();
      };

      // Everything that is not a page of this app (home page, examples, downloads) has to be requested from the server
      $scope.$on('$locationChangeStart', function (event, newUrl) {
        var path = $location.path();
        if (path !== initialPath && (isLandingPage || !getPage(path))) {
          event.preventDefault();
          $window.location.href = newUrl;
        }
      });

      $scope.$on('$includeContentLoaded', function () {
        $scope.loading = false;

        // Do not touch the scroll position of a page that the user may already be reading
        if (!isFirstPage || $location.hash()) $anchorScroll();
        if (!isFirstPage) document.getElementById('main').focus({ preventScroll: true });
        isFirstPage = false;
      });

      $scope.$on('$includeContentError', function () {
        $scope.loading = false;
        $scope.loadingError = true;
      });

      $scope.$watch(
        function docsPathWatch() {
          return $location.path();
        },
        function docsPathWatchAction(path) {
          // `$locationChangeStart` is about to leave this app, see above
          if (isLandingPage || (path !== initialPath && !getPage(path))) return;

          var page = ($scope.currentPage = getPage(path));
          var partialPath = getPartialPath(page);

          $scope.toc = false;
          $scope.currentArea = NG_NAVIGATION[page ? page.area : 'api'];
          $scope.breadcrumb = [];

          if (partialPath !== $scope.partialPath) {
            $scope.loading = true;
            $scope.loadingError = false;
            $scope.partialPath = partialPath;
          }

          if (page) {
            page.path.split('/').reduce(function (parentPath, part) {
              var url = parentPath + part;
              $scope.breadcrumb.push({ name: (NG_PAGES[url] && NG_PAGES[url].name) || part, url: url });
              return url + '/';
            }, '');

            if (!isFirstPage) document.title = page.name + ' - ' + $scope.currentArea.name + ' - AngularJS';
          }
        }
      );
    }
  ]);
