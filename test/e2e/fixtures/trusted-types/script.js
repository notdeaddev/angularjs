angular
  .module('test', ['ngMessages', 'ngRoute', 'ngSanitize'])
  .config(function ($routeProvider) {
    $routeProvider.otherwise({ template: '<b>view {{ 1 + 1 }}</b>' });
  })
  .component('myInline', { template: '<b>inline {{ 1 + 1 }}</b> text' })
  .component('myUrl', { templateUrl: 'url.html' })
  .component('myItem', { template: '<i>{{ $ctrl.text }}</i>', bindings: { text: '<' } })
  .component('myScripts', {
    template:
      '<svg><script href="{{ $ctrl.url }}"></script><script xlink:href="{{ $ctrl.url }}"></script></svg>' +
      '<object data="{{ $ctrl.url }}" type="text/none"></object>',
    controller: function () {
      this.url = 'ng-src.js';
    }
  })
  .directive('myReplace', function () {
    return { replace: true, template: '<b class="replaced">replaced {{ 1 + 1 }}</b>' };
  })
  .directive('myReplaceUrl', function () {
    return { replace: true, templateUrl: 'replace.html' };
  })
  .directive('myCircle', function () {
    return { replace: true, templateNamespace: 'svg', template: '<circle r="2"></circle>' };
  })
  .directive('myGroup', function () {
    return { replace: true, transclude: true, templateNamespace: 'svg', template: '<g ng-transclude></g>' };
  })
  .directive('myObserver', function () {
    return function (scope, element, attrs) {
      window.iframeAttrs = attrs;
      attrs.$observe('srcdoc', function (value) {
        window.observed = value;
      });
    };
  })
  .controller('TestController', function ($http, $sce) {
    var vm = this;
    vm.items = ['a', 'b'];
    vm.dirtyHtml = '<details open><b>sanitized</b></details><img src="x" onerror="window.hacked = true">';
    vm.trustedHtml = $sce.trustAsHtml('<b title="x">trusted</b>');
    vm.nullHtml = null;
    vm.scriptUrl = 'ng-src.js';
    $http.jsonp('jsonp.js').then(function (response) {
      vm.jsonp = response.data;
    });
  });
