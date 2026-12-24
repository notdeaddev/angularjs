'use strict';

angular
  .module('errors', [])

  /**
   * Replace the content of the element (the template of an error message) with the actual error message: each `{0}`,
   * `{1}`, ... is replaced with the value of the query parameter `p0`, `p1`, ...
   *
   * **Security:** anyone can craft a link to an error page, so the parameters are not to be trusted. They must only ever
   * be added to the document as text. HTML is never parsed here, and only http(s) and mailto URLs are turned into links.
   */
  .directive('errorDisplay', [
    '$document',
    '$location',
    function ($document, $location) {
      // The capturing group makes `split()` return the links, too: these are the items with an odd index
      var LINK_REGEXP = /(\bhttps?:\/\/[^\s<>"'`]*[^\s<>"'`.;,(){}]|(?:\bmailto:)?[\w.%+-]{1,64}@[\w-]+(?:\.[\w-]+)+)/;
      var STACK_TRACE_REGEXP = /:\d+:\d+$/;
      var MAX_LINK_LENGTH = 60;

      function interpolate(template, params) {
        return template.replace(/\{(\d+)\}/g, function (match, index) {
          var param = params['p' + index];
          return angular.isDefined(param) ? String(param) : match;
        });
      }

      function createLink(url) {
        var link = $document[0].createElement('a');
        var text = url.replace(/^mailto:/, '');
        var isEmail = !/^https?:/.test(url);

        link.href = (isEmail && url === text ? 'mailto:' : '') + url;
        link.target = '_blank';
        link.rel = 'noopener noreferrer nofollow';
        link.textContent = text.length > MAX_LINK_LENGTH ? text.slice(0, MAX_LINK_LENGTH - 3) + '...' : text;
        return link;
      }

      return {
        // Neither compile nor interpolate the content
        priority: 1001,
        terminal: true,
        link: function (scope, element) {
          var message = interpolate(element.text(), $location.search());

          element.empty();
          message.split(LINK_REGEXP).forEach(function (part, index) {
            var isLink = index % 2 && !STACK_TRACE_REGEXP.test(part);
            element[0].appendChild(isLink ? createLink(part) : $document[0].createTextNode(part));
          });
        }
      };
    }
  ]);
