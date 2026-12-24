'use strict';

angular
  .module('docsApp', ['docsData', 'DocsController', 'directives', 'errors', 'examples', 'search', 'tutorials'])

  .config([
    '$locationProvider',
    '$compileProvider',
    function ($locationProvider, $compileProvider) {
      $locationProvider.html5Mode(true);
      $compileProvider.debugInfoEnabled(false);
    }
  ]);
