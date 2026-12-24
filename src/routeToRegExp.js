'use strict';

/* exported routeToRegExp */

/**
 * @param {string} path - The path to parse. (It is assumed to have query and hash stripped off.)
 * @param {Object} opts - Options.
 * @return {Object} - An object containing an array of path parameter names (`keys`) and a regular
 *     expression (`regexp`) that can be used to identify a matching URL and extract the path
 *     parameter values. `$$exec(url)` finds the same parameters as `regexp.exec(url)`, but it is safe to use
 *     with untrusted URLs.
 *
 * @description
 * Parses the given path, extracting path parameter names and a regular expression to match URLs.
 *
 * Originally inspired by `pathRexp` in `visionmedia/express/lib/utils.js`.
 */
function routeToRegExp(path, opts) {
  var keys = [];

  var pattern = path
    .replace(/([().])/g, '\\$1')
    .replace(/(\/)?:(\w+)(\*\?|[?*])?/g, function (_, slash, key, option) {
      var optional = option === '?' || option === '*?';
      var star = option === '*' || option === '*?';
      keys.push({ name: key, optional: optional });
      slash = slash || '';
      return (optional ? '(?:' + slash : slash + '(?:') + (star ? '(.+?)' : '([^/]+)') + (optional ? '?)?' : ')');
    })
    .replace(/([/$*])/g, '\\$1');

  if (opts.ignoreTrailingSlashes) {
    pattern = pattern.replace(/\/+$/, '') + '/*';
  }

  var regexp = new RegExp('^' + pattern + '(?:[?#]|$)', opts.caseInsensitiveMatch ? 'i' : '');
  // Paths are not completely escaped above, so they can contain regular expression syntax. The matcher
  // supports only the common `/path/?`.
  var hasRegExpSyntax = /[\\^+|[\]{}]|(?:^|[?\n])\?/.test(path.replace(/:\w+(?:\*\?|[?*])?/g, '\n'));

  return {
    keys: keys,
    regexp: regexp,
    $$regexp: regexp, // Unlike `regexp`, applications do not replace it
    $$exec: hasRegExpSyntax ? regexp.exec.bind(regexp) : createRouteMatcher(path, opts)
  };
}

/**
 * With several parameters next to each other, e.g. `/:year-:month-:day`, the regular expression can need
 * polynomial time for a URL that does not match. This does the same as a backtracking regular expression
 * engine, but it never tries the same instruction at the same position twice. So the time is at most
 * `instructions * url.length`.
 */
function createRouteMatcher(path, opts) {
  // Every instruction is one of:
  // - {test: Function}: consume one character
  // - {fork: [number, number]}: continue with the first instruction, or with the second one if that fails
  // - {save: number}: save the current position
  // - {end: true}
  var program = [];
  var keyCount = 0;
  var ignoreCase = opts.caseInsensitiveMatch;

  path.split(/(\/?:\w+(?:\*\?|[?*])?)/).forEach(function (token, index) {
    var isParam = index % 2 === 1;
    if (!isParam) {
      (token.match(/[^?]\??/g) || []).forEach(function (char) {
        addChar(char.charAt(0), char.length > 1);
      });
      return;
    }

    var parts = /^(\/?):\w+(\*?)(\??)$/.exec(token);
    var star = !!parts[2];
    var optionalForks = [];

    if (parts[3]) addOptionalFork();
    if (parts[1]) addChar('/');
    if (parts[3]) addOptionalFork();

    program.push({ save: 2 * keyCount });
    var start = program.length;
    program.push({ test: star ? isNoLineTerminator : isNoSlash });
    program.push({ fork: star ? [start + 2, start] : [start, start + 2] });
    program.push({ save: 2 * keyCount + 1 });
    keyCount++;

    optionalForks.forEach(function (instruction) {
      instruction.fork[1] = program.length;
    });

    function addOptionalFork() {
      var instruction = { fork: [program.length + 1, 0] };
      optionalForks.push(instruction);
      program.push(instruction);
    }
  });

  if (opts.ignoreTrailingSlashes) {
    if (program.length && program[program.length - 1].isSlash) program.pop();
    var loop = program.length;
    program.push({ fork: [loop + 1, loop + 3] });
    addChar('/');
    program.push({ fork: [loop + 1, loop + 3] });
  }
  program.push({ end: true });

  return function exec(url) {
    var width = url.length + 1;
    var visited = new Set();
    var pending = [{ index: 0, position: 0, saved: [] }];

    while (pending.length) {
      var state = pending.pop();
      var index = state.index;
      var position = state.position;
      var saved = state.saved;

      while (!visited.has(index * width + position)) {
        visited.add(index * width + position);
        var instruction = program[index];

        if (instruction.end) {
          if (position === url.length || /[?#]/.test(url.charAt(position))) return createResult(url, saved);
          break;
        } else if (instruction.fork) {
          pending.push({ index: instruction.fork[1], position: position, saved: saved });
          index = instruction.fork[0];
        } else if (instruction.test) {
          if (position === url.length || !instruction.test(url.charAt(position))) break;
          index++;
          position++;
        } else {
          saved = saved.slice();
          saved[instruction.save] = position;
          index++;
        }
      }
    }
    return null;
  };

  function createResult(url, saved) {
    var result = [url];
    for (var i = 0; i < keyCount; i++) {
      result.push(saved[2 * i + 1] === undefined ? undefined : url.slice(saved[2 * i], saved[2 * i + 1]));
    }
    return result;
  }

  function addChar(char, isOptional) {
    var expected = normalizeCase(char);
    if (isOptional) program.push({ fork: [program.length + 1, program.length + 2] });
    program.push({
      isSlash: char === '/' && !isOptional,
      test: function (actual) {
        return normalizeCase(actual) === expected;
      }
    });
  }

  // The same as for the `i` flag of regular expressions
  function normalizeCase(char) {
    if (!ignoreCase) return char;
    var upper = char.toUpperCase();
    return upper.length !== 1 || (char.charCodeAt(0) > 127 && upper.charCodeAt(0) < 128) ? char : upper;
  }

  function isNoSlash(char) {
    return char !== '/';
  }

  function isNoLineTerminator(char) {
    return !/[\n\r\u2028\u2029]/.test(char);
  }
}
