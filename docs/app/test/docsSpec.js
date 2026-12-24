'use strict';

describe('DocsController', function () {
  var $scope, $anchorScroll, $location, $window, main;

  angular
    .module('docsData', [])
    .value('NG_PAGES', {
      api: { name: 'API Reference', area: 'api', path: 'api' },
      'api/ng': { name: 'ng', area: 'api', path: 'api/ng' },
      'api/ng/ngApp': { name: 'ngApp', area: 'api', path: 'api/ng/ngApp' },
      'guide/module': { name: 'Modules', area: 'guide', path: 'guide/module' }
    })
    .value('NG_NAVIGATION', { api: { name: 'API' }, guide: { name: 'Developer Guide' } })
    .value('CURRENT_NG_VERSION', { full: '1.2.3', codeName: 'foo-bar' });

  beforeEach(
    module('DocsController', function ($provide, $locationProvider) {
      $locationProvider.html5Mode({ enabled: true, requireBase: false });
      $anchorScroll = jasmine.createSpy('$anchorScroll');
      $provide.value('$anchorScroll', $anchorScroll);
      $window = { location: {} };
    })
  );

  beforeEach(function () {
    main = document.createElement('main');
    main.id = 'main';
    main.tabIndex = -1;
    document.body.appendChild(main);
  });

  afterEach(function () {
    document.body.removeChild(main);
  });

  function createController(path) {
    inject(function ($rootScope, $controller, _$location_) {
      $location = _$location_;
      $location.url(path);
      $scope = $rootScope;
      $controller('DocsController', { $scope: $scope, $window: $window });
      $scope.$digest();
    });
  }

  function navigate(url) {
    $location.url(url);
    $scope.$digest();
  }

  it('should show the page of the current path', function () {
    createController('/api/ng/ngApp');

    expect($scope.version).toBe('1.2.3 foo-bar');
    expect($scope.partialPath).toBe('partials/api/ng/ngApp.html');
    expect($scope.currentArea.name).toBe('API');
    expect($scope.breadcrumb).toEqual([
      { name: 'API Reference', url: 'api' },
      { name: 'ng', url: 'api/ng' },
      { name: 'ngApp', url: 'api/ng/ngApp' }
    ]);
  });

  it('should be resilient to trailing slashes, `index` and `.html`', function () {
    ['/api/ng', '/api/ng/', '/api/ng/index', '/api/ng/index/', '/api/ng/index.html', '/api/ng.html'].forEach(
      function (path) {
        createController(path);
        expect($scope.partialPath).toBe('partials/api/ng.html');
      }
    );
  });

  it('should show the 404 content if there is no such page', function () {
    ['/api/nope', '/constructor', '/toString'].forEach(function (path) {
      createController(path);
      expect($scope.currentPage).toBeUndefined();
      expect($scope.partialPath).toBe('Error404.html');
    });
  });

  it('should navigate to other pages without a request for the whole page', function () {
    createController('/api/ng');
    $scope.$broadcast('$includeContentLoaded');
    navigate('/guide/module#foo');

    expect($scope.partialPath).toBe('partials/guide/module.html');
    expect(document.title).toBe('Modules - Developer Guide - AngularJS');
    expect($window.location.href).toBeUndefined();
  });

  it('should request everything that is not a page from the server', function () {
    var partialPaths = [];
    createController('/api/ng');
    $scope.$watch('partialPath', function (partialPath) {
      partialPaths.push(partialPath);
    });
    navigate('/1.2.3/angular.min.js');

    expect($window.location.href).toMatch(/\/1\.2\.3\/angular\.min\.js$/);
    expect($location.path()).toBe('/api/ng');
    // Not even for a moment, as the missing content would be requested
    expect(partialPaths).toEqual(['partials/api/ng.html']);
  });

  describe('after the content is loaded', function () {
    it('should keep the scroll position and the focus on the first page', function () {
      createController('/api/ng');
      $scope.$broadcast('$includeContentLoaded');

      expect($anchorScroll).not.toHaveBeenCalled();
      expect(document.activeElement).not.toBe(main);
    });

    it('should scroll to the anchor on the first page', function () {
      createController('/api/ng#foo');
      $scope.$broadcast('$includeContentLoaded');

      expect($anchorScroll).toHaveBeenCalled();
    });

    it('should scroll, and focus the content, on the next pages', function () {
      createController('/api/ng');
      $scope.$broadcast('$includeContentLoaded');
      navigate('/guide/module');
      $scope.$broadcast('$includeContentLoaded');

      expect($anchorScroll).toHaveBeenCalled();
      expect(document.activeElement).toBe(main);
    });

    it('should hide the loading indicator', inject(function ($compile) {
      createController('/api/ng');
      var element = $compile('<div ng-show="loading">Loading &hellip;</div>')($scope);
      $scope.$digest();
      expect(element.hasClass('ng-hide')).toBe(false);

      $scope.$broadcast('$includeContentLoaded');
      $scope.$digest();
      expect(element.hasClass('ng-hide')).toBe(true);
    }));
  });
});

describe('content rendered at build time', function () {
  it('should be handed over to `ngInclude`', function () {
    var content = document.createElement('div');
    content.id = 'content';
    content.innerHTML = '<h1>foo</h1>';
    document.body.appendChild(content);

    module('DocsController');
    inject(function ($templateCache) {
      expect($templateCache.get('Error404.html')).toBe('<h1>foo</h1>');
      expect(content.innerHTML).toBe('');
    });

    document.body.removeChild(content);
  });
});
