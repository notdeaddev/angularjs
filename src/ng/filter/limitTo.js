'use strict';

/**
 * @ngdoc filter
 * @name limitTo
 * @kind function
 *
 * @description
 * Creates a new array or string containing only a specified number of elements. The elements are
 * taken from either the beginning or the end of the source array, string or number, as specified by
 * the value and sign (positive or negative) of `limit`. Other array-like objects are also supported
 * (e.g. array subclasses, NodeLists, jqLite/jQuery collections etc). If a number is used as input,
 * it is converted to a string.
 *
 * @param {Array|ArrayLike|string|number} input - Array/array-like, string or number to be limited.
 * @param {string|number} limit - The length of the returned array or string. If the `limit` number
 *     is positive, `limit` number of items from the beginning of the source array/string are copied.
 *     If the number is negative, `limit` number  of items from the end of the source array/string
 *     are copied. The `limit` will be trimmed if it exceeds `array.length`. If `limit` is undefined,
 *     the input will be returned unchanged.
 * @param {(string|number)=} begin - Index at which to begin limitation. As a negative index,
 *     `begin` indicates an offset from the end of `input`. Defaults to `0`.
 * @returns {Array|string} A new sub-array or substring of length `limit` or less if the input had
 *     less than `limit` elements.
 *
 * @example
   <example module="limitToExample" name="limit-to-filter">
     <file name="index.html">
       <script>
         angular.module('limitToExample', [])
           .controller('ExampleController', ['$scope', function($scope) {
             $scope.numbers = [1,2,3,4,5,6,7,8,9];
             $scope.letters = "abcdefghi";
             $scope.longNumber = 2345432342;
             $scope.numLimit = 3;
             $scope.letterLimit = 3;
             $scope.longNumberLimit = 3;
           }]);
       </script>
       <div ng-controller="ExampleController">
         <label>
            Limit {{numbers}} to:
            <input type="number" step="1" ng-model="numLimit">
         </label>
         <p>Output numbers: {{ numbers | limitTo:numLimit }}</p>
         <label>
            Limit {{letters}} to:
            <input type="number" step="1" ng-model="letterLimit">
         </label>
         <p>Output letters: {{ letters | limitTo:letterLimit }}</p>
         <label>
            Limit {{longNumber}} to:
            <input type="number" step="1" ng-model="longNumberLimit">
         </label>
         <p>Output long number: {{ longNumber | limitTo:longNumberLimit }}</p>
       </div>
     </file>
     <file name="e2e.spec.js" type="e2e">
       let numLimitInput,
         letterLimitInput,
         longNumberLimitInput,
         limitedNumbers,
         limitedLetters,
         limitedLongNumber;

       test.beforeEach(({ page }) => {
         numLimitInput = page.locator('[ng-model="numLimit"]');
         letterLimitInput = page.locator('[ng-model="letterLimit"]');
         longNumberLimitInput = page.locator('[ng-model="longNumberLimit"]');
         limitedNumbers = page.getByText('Output numbers:');
         limitedLetters = page.getByText('Output letters:');
         limitedLongNumber = page.getByText('Output long number:');
       });

       test('should limit the number array to first three items', async () => {
         await expect(numLimitInput).toHaveValue('3');
         await expect(letterLimitInput).toHaveValue('3');
         await expect(longNumberLimitInput).toHaveValue('3');
         await expect(limitedNumbers).toHaveText('Output numbers: [1,2,3]');
         await expect(limitedLetters).toHaveText('Output letters: abc');
         await expect(limitedLongNumber).toHaveText('Output long number: 234');
       });

       test('should update the output when -3 is entered', async () => {
         await numLimitInput.fill('-3');
         await letterLimitInput.fill('-3');
         await longNumberLimitInput.fill('-3');
         await expect(limitedNumbers).toHaveText('Output numbers: [7,8,9]');
         await expect(limitedLetters).toHaveText('Output letters: ghi');
         await expect(limitedLongNumber).toHaveText('Output long number: 342');
       });

       test('should not exceed the maximum size of input array', async () => {
         await numLimitInput.fill('100');
         await letterLimitInput.fill('100');
         await longNumberLimitInput.fill('100');
         await expect(limitedNumbers).toHaveText('Output numbers: [1,2,3,4,5,6,7,8,9]');
         await expect(limitedLetters).toHaveText('Output letters: abcdefghi');
         await expect(limitedLongNumber).toHaveText('Output long number: 2345432342');
       });
     </file>
   </example>
*/
function limitToFilter() {
  return function (input, limit, begin) {
    if (Math.abs(Number(limit)) === Infinity) {
      limit = Number(limit);
    } else {
      limit = toInt(limit);
    }
    if (isNumberNaN(limit)) return input;

    if (isNumber(input)) input = input.toString();
    if (!isArrayLike(input)) return input;

    begin = !begin || isNaN(begin) ? 0 : toInt(begin);
    begin = begin < 0 ? Math.max(0, input.length + begin) : begin;

    if (limit >= 0) {
      return sliceFn(input, begin, begin + limit);
    } else {
      if (begin === 0) {
        return sliceFn(input, limit, input.length);
      } else {
        return sliceFn(input, Math.max(0, begin + limit), begin);
      }
    }
  };
}

function sliceFn(input, begin, end) {
  if (isString(input)) return input.slice(begin, end);

  return slice.call(input, begin, end);
}
