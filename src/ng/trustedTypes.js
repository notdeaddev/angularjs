'use strict';

/* * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * *
 *     Any commits to this file should be reviewed with security in mind.  *
 *   Changes to this file can potentially create security vulnerabilities. *
 *          An approval from 2 Core members with history of modifying      *
 *                         this file is required.                          *
 *                                                                         *
 *  Does the change somehow allow for arbitrary javascript to be executed? *
 *    Or allows for someone to change the prototype of built-in objects?   *
 *     Or gives undesired access to variables likes document or window?    *
 * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * */

/* exported $$TrustedTypesProvider */

// The types that the browser requires, by `$sce` context
var TRUSTED_TYPES = {
  html: 'TrustedHTML',
  js: 'TrustedScript',
  resourceUrl: 'TrustedScriptURL'
};

// All the injectors of the page share the policy, because the CSP can forbid a second one with the same name
var trustedTypesPolicy;

function createTrustedTypesPolicy(window) {
  // There can be a partial polyfill of `trustedTypes`, without the types
  if (!window.TrustedHTML) return null;
  try {
    return window.trustedTypes.createPolicy('angularjs', {
      createHTML: identity,
      createScript: identity,
      createScriptURL: identity
    });
  } catch (e) {
    // The CSP does not allow this policy. The `default` policy of the application can still handle the strings.
    return null;
  }
}

/**
 * Private service that turns strings into the objects that the browser requires on a page with the CSP
 * `require-trusted-types-for 'script'`. The strings are not checked, so they must be templates, or have passed
 * `$sce.getTrusted()`. Without Trusted Types, the values are returned as they are.
 * @this
 */
function $$TrustedTypesProvider() {
  this.$get = function () {
    if (isUndefined(trustedTypesPolicy)) trustedTypesPolicy = createTrustedTypesPolicy(window);

    var policy = trustedTypesPolicy;
    // jQuery gets the same strings as ever: before version 4, it mistakes a `TrustedHTML` object for a node
    var isJqLite = jqLite === JQLite;
    var isEnforced;

    return {
      html: trustHtml,

      /** For `jqLite(html)` and `$compile(html)` */
      elementHtml: function (value) {
        // jqLite refuses the strings that do not start with a tag
        return isJqLite && /^\s*</.test(value) ? trustHtml(trim(value)) : value;
      },

      /** Same as `$element.html(value)` */
      setHtml: function ($element, value) {
        return $element.html(isJqLite && !needsString($element[0], 'innerHTML') ? trust('html', value) : value);
      },

      /** The value for an attribute, after `$sce.getTrusted(context, value)` */
      attribute: function (node, name, context, value) {
        if (!policy || needsString(node, 'setAttribute')) return value;
        var type = window.trustedTypes.getAttributeType(
          node.localName,
          name.replace(/^xlink:/, ''),
          node.namespaceURI,
          /^xlink:/.test(name) ? 'http://www.w3.org/1999/xlink' : ''
        );
        // Chrome 131 requires a type for the URL of SVG scripts, but does not report it
        if (!type && context === 'resourceUrl' && node.localName === 'script') type = TRUSTED_TYPES[context];
        return type && type === TRUSTED_TYPES[context] ? trust(context, value) : value;
      },

      /** The value for a property, after `$sce.getTrusted(context, value)` */
      property: function (node, name, context, value) {
        if (!policy) return value;
        var type = window.trustedTypes.getPropertyType(node.localName, name, node.namespaceURI);
        if (!type || type !== TRUSTED_TYPES[context] || needsString(node, name)) return value;
        // Same conversions as the browser: these values empty the element
        if (
          (value === null && /^(inner|outer|textContent)/.test(name)) ||
          (isUndefined(value) && name === 'textContent')
        ) {
          value = '';
        }
        return trust(context, String(value));
      }
    };

    function trustHtml(value) {
      return needsString(window.Element.prototype, 'innerHTML') ? value : trust('html', value);
    }

    /**
     * Custom elements, and libraries that replace the setters of the browser, can expect strings. They only get
     * objects if the page needs them.
     */
    function needsString(object, name) {
      if (!policy) return true;

      var descriptor;
      while (object && !(descriptor = Object.getOwnPropertyDescriptor(object, name))) {
        object = Object.getPrototypeOf(object);
      }
      if (!descriptor) return false;

      var setter = descriptor.set || descriptor.value;
      if (isFunction(setter) && /\[native code\]/.test(Function.prototype.toString.call(setter))) return false;

      if (isUndefined(isEnforced)) {
        // The browser reports a violation if it is enforced, so only try it when it matters
        try {
          window.document.createElement('div').innerHTML = ' ';
          isEnforced = false;
        } catch (e) {
          isEnforced = true;
        }
      }
      return !isEnforced;
    }

    function trust(context, value) {
      // e.g. from `TrustedHTML` to `createHTML`
      return policy && isString(value) ? policy[TRUSTED_TYPES[context].replace('Trusted', 'create')](value) : value;
    }
  };
}
