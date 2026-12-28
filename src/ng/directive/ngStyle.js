'use strict';

/**
 * @ngdoc directive
 * @name ngStyle
 * @restrict AC
 *
 * @description
 * The `ngStyle` directive allows you to set CSS style on an HTML element conditionally.
 *
 * @knownIssue
 * You should not use {@link guide/interpolation interpolation} in the value of the `style`
 * attribute, when using the `ngStyle` directive on the same element.
 * See {@link guide/interpolation#known-issues here} for more info.
 *
 * @element ANY
 * @param {expression} ngStyle
 *
 * {@link guide/expression Expression} which evals to an
 * object whose keys are CSS style names and values are corresponding values for those CSS
 * keys.
 *
 * Give the lengths with their unit, e.g. `'12px'`: jqLite never adds one to a number, and jQuery 4 only adds `px` to a
 * few properties, such as `width`.
 *
 * Since some CSS style names are not valid keys for an object, they must be quoted.
 * See the 'background-color' style in the example below.
 *
 * @example
   <example name="ng-style">
     <file name="index.html">
        <input type="button" value="set color" ng-click="myStyle={color:'red'}">
        <input type="button" value="set background" ng-click="myStyle={'background-color':'blue'}">
        <input type="button" value="clear" ng-click="myStyle={}">
        <br/>
        <span ng-style="myStyle">Sample Text</span>
        <pre>myStyle={{myStyle}}</pre>
     </file>
     <file name="style.css">
       span {
         color: black;
       }
     </file>
     <file name="e2e.spec.js" type="e2e">
       let colorSpan;

       test.beforeEach(({ page }) => {
         colorSpan = page.locator('span');
       });

       test('should check ng-style', async ({ page }) => {
         await expect(colorSpan).toHaveCSS('color', 'rgb(0, 0, 0)');
         await page.getByRole('button', { name: 'set color' }).click();
         await expect(colorSpan).toHaveCSS('color', 'rgb(255, 0, 0)');
         await page.getByRole('button', { name: 'clear' }).click();
         await expect(colorSpan).toHaveCSS('color', 'rgb(0, 0, 0)');
       });
     </file>
   </example>
 */
var ngStyleDirective = ngDirective(function (scope, element, attr) {
  scope.$watchCollection(attr.ngStyle, function ngStyleWatchAction(newStyles, oldStyles) {
    if (oldStyles && newStyles !== oldStyles) {
      forEach(oldStyles, function (val, style) {
        element.css(style, '');
      });
    }
    if (newStyles) element.css(newStyles);
  });
});
