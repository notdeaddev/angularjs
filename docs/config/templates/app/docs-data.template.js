'use strict';

// Meta data used by the AngularJS docs app
angular.module('docsData', [])
  .value('NG_PAGES', {$ doc.pages | dump $})
  .value('NG_NAVIGATION', {$ doc.areas | dump $})
  .value('CURRENT_NG_VERSION', {$ version | dump $});
