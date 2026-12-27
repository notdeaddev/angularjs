'use strict';

/**
 * @this
 * @description
 * Private service to sanitize uris for links and images. Used by $compile and $sanitize.
 */
function $$SanitizeUriProvider() {
  var aHrefSanitizationTrustedUrlList = /^\s*(https?|s?ftp|mailto|tel|file):/,
    imgSrcSanitizationTrustedUrlList = /^\s*((https?|ftp|file|blob):|data:image\/)/;

  /**
   * @description
   * Retrieves or overrides the default regular expression that is used for determining trusted safe
   * urls during a[href] sanitization.
   *
   * The sanitization is a security measure aimed at prevent XSS attacks via HTML anchor links.
   *
   * Any url due to be assigned to an `a[href]` attribute via interpolation is marked as requiring
   * the $sce.URL security context. When interpolation occurs a call is made to `$sce.trustAsUrl(url)`
   * which in turn may call `$$sanitizeUri(url, isMedia)` to sanitize the potentially malicious URL.
   *
   * If the URL matches the `aHrefSanitizationTrustedUrlList` regular expression, it is returned unchanged.
   *
   * If there is no match the URL is returned prefixed with `'unsafe:'` to ensure that when it is written
   * to the DOM it is inactive and potentially malicious code will not be executed.
   *
   * @param {RegExp=} regexp New regexp to trust urls with.
   * @returns {RegExp|ng.$compileProvider} Current RegExp if called without value or self for
   *    chaining otherwise.
   */
  this.aHrefSanitizationTrustedUrlList = function (regexp) {
    if (isDefined(regexp)) {
      aHrefSanitizationTrustedUrlList = regexp;
      return this;
    }
    return aHrefSanitizationTrustedUrlList;
  };

  /**
   * @description
   * Retrieves or overrides the default regular expression that is used for determining trusted safe
   * urls during img[src] sanitization.
   *
   * The sanitization is a security measure aimed at prevent XSS attacks via HTML image src links.
   *
   * Any URL due to be assigned to an `img[src]` attribute via interpolation is marked as requiring
   * the $sce.MEDIA_URL security context. When interpolation occurs a call is made to
   * `$sce.trustAsMediaUrl(url)` which in turn may call `$$sanitizeUri(url, isMedia)` to sanitize
   * the potentially malicious URL.
   *
   * If the URL matches the `imgSrcSanitizationTrustedUrlList` regular expression, it is returned
   * unchanged.
   *
   * If there is no match the URL is returned prefixed with `'unsafe:'` to ensure that when it is written
   * to the DOM it is inactive and potentially malicious code will not be executed.
   *
   * @param {RegExp=} regexp New regexp to trust urls with.
   * @returns {RegExp|ng.$compileProvider} Current RegExp if called without value or self for
   *    chaining otherwise.
   */
  this.imgSrcSanitizationTrustedUrlList = function (regexp) {
    if (isDefined(regexp)) {
      imgSrcSanitizationTrustedUrlList = regexp;
      return this;
    }
    return imgSrcSanitizationTrustedUrlList;
  };

  this.$get = function () {
    return function sanitizeUri(uri, isMediaUrl) {
      // if (!uri) return uri;
      var regex = isMediaUrl ? imgSrcSanitizationTrustedUrlList : aHrefSanitizationTrustedUrlList;
      var normalizedVal = urlResolve(uri && uri.trim()).href;
      if (normalizedVal !== '' && !normalizedVal.match(regex)) {
        return 'unsafe:' + normalizedVal;
      }
      return uri;
    };
  };
}

/**
 * Private helper to replace the URLs of a `srcset` value. Used by $compile and $sanitize.
 *
 * The result is always serialized from the parsed candidates, so that the browser can not come to
 * a different conclusion than us about what is a URL and what is a descriptor.
 */
function mapSrcsetUrls(value, mapUrl) {
  var candidates = parseSrcset(value);
  var result = '';

  for (var i = 0; i < candidates.length; i++) {
    var descriptor = candidates[i].descriptor;

    // The URL must not end with a comma, or the browser would read the descriptor as the next URL
    result += mapUrl(candidates[i].url).replace(/,$/, '%2C');
    if (descriptor) result += ' ' + descriptor;
    // Without a descriptor, the whitespace prevents the comma from becoming a part of the URL
    if (i < candidates.length - 1) result += descriptor ? ',' : ' ,';
  }
  return result;
}

/**
 * Split a `srcset` value in a single pass, in the same way that browsers do:
 * https://html.spec.whatwg.org/multipage/images.html#parsing-a-srcset-attribute
 */
function parseSrcset(value) {
  var candidates = [];
  value = trim(value);
  var hasWhitespace = /[ \t\n\f\r]/.test(value);

  // Skip whitespace and commas, then read until the next whitespace
  var urlRegexp = /[^ \t\n\f\r,][^ \t\n\f\r]*/g;
  var match;

  while ((match = urlRegexp.exec(value))) {
    var url = stripTrailingCommas(match[0]);

    if (!hasWhitespace) {
      // Browsers see a single URL here, but AngularJS has always seen a list of absolute URLs.
      // All other commas are a part of the URL, e.g. of a `data:` URL.
      forEach(url.split(/,(?=[a-z][a-z\d+.-]*:)/i), function (url) {
        candidates.push({ url: stripTrailingCommas(url) });
      });
      break;
    } else if (url !== match[0]) {
      // The candidate ends with the comma, there is no descriptor
      candidates.push({ url: url });
    } else {
      // The descriptor ends at the next comma that is not inside of parentheses
      var start = urlRegexp.lastIndex;
      var end = start;
      var inParens = false;
      for (; end < value.length; end++) {
        var char = value.charAt(end);
        if (char === ',' && !inParens) break;
        if (char === '(') inParens = true;
        if (char === ')') inParens = false;
      }
      var descriptor = trim(value.slice(start, end));
      // There are no valid descriptors with parentheses
      candidates.push({ url: url, descriptor: /[()]/.test(descriptor) ? '' : descriptor });
      urlRegexp.lastIndex = end;
    }
  }
  return candidates;
}

function stripTrailingCommas(url) {
  var end = url.length;
  while (url.charAt(end - 1) === ',') end--;
  return url.slice(0, end);
}
