'use strict';

/* exported ngModelPropDirective */
/* global
  ngModelMinErr: false
 */

/**
 * @ngdoc directive
 * @name ngModelProp
 * @restrict A
 *
 * @description
 * The `ngModelProp` directive makes {@link ng.directive:ngModel `ngModel`} work with a DOM property.
 * Use it on the elements that AngularJS does not bind on its own: `<input type="file">` and
 * [custom elements](https://developer.mozilla.org/docs/Web/API/Web_components/Using_custom_elements).
 *
 * ```html
 * <input type="file" ng-model="$ctrl.file" ng-model-prop>
 * <my-input ng-model="$ctrl.text" ng-model-prop></my-input>
 * <my-switch ng-model="$ctrl.on" ng-model-prop="checked"></my-switch>
 * ```
 *
 * - The property is read on the `input` and `change` events, and on the events of the `updateOn` option of
 *   {@link ng.directive:ngModelOptions `ngModelOptions`}. If your element has its own events, name
 *   them there, for example `ng-model-options="{updateOn: 'my-change'}"`. An event does not update the model if
 *   the property still has the value of the model (compared with `===`).
 * - The property is written when the model changes. For the property `value`, `null` and `undefined` are
 *   written as `''`.
 * - `required` treats `null`, `undefined`, `''` and `[]` as empty, and also `false`, unless the property
 *   is `value`.
 * - If a custom element is not defined yet, nothing is read or written until it is.
 *
 * `ngModelProp` cannot be used on `textarea`, `select`, or on inputs of another type than `file`, because
 * `ngModel` already binds them.
 *
 * ## File inputs
 *
 * The model is a [`File`](https://developer.mozilla.org/docs/Web/API/File), or `null` if there is no selected
 * file. With the `multiple` attribute, it is an array of `File`. The value of the `ng-model-prop` attribute is
 * not used.
 *
 * Browsers do not allow a page to select a file. An empty model clears the input, but any other value that you
 * assign to the model is not shown in the input.
 *
 * ## Security
 *
 * The property is written with the same rules as {@link ng.directive:ngProp `ng-prop-*`}: for example,
 * `innerHTML` needs trusted or sanitized HTML, and event handlers such as `onclick` are not allowed. See
 * {@link $compileProvider#addPropertySecurityContext} to protect the properties of your custom elements. The
 * name of the property cannot be interpolated.
 *
 * @param {string=} ngModelProp The name of the property, in camelCase. It is not an expression.
 *    Default: `value`.
 *
 * @example
 * <example name="ng-model-prop" module="ngModelPropExample">
 *   <file name="index.html">
 *     <form name="form" ng-controller="ExampleController">
 *       <label>Files: <input type="file" name="files" multiple required ng-model="files" ng-model-prop></label>
 *       <button type="button" ng-click="files = []">Clear</button>
 *       <p ng-show="form.files.$error.required">Select at least one file.</p>
 *       <ul>
 *         <li ng-repeat="file in files">{{file.name}} ({{file.size}} bytes)</li>
 *       </ul>
 *
 *       <my-switch ng-model="on" ng-model-prop="checked"></my-switch>
 *       <button type="button" ng-click="on = !on">Toggle</button>
 *       <p id="on">on = {{on}}</p>
 *     </form>
 *   </file>
 *   <file name="script.js">
 *     customElements.define('my-switch', class extends HTMLElement {
 *       connectedCallback() {
 *         this.innerHTML = '<button type="button"></button>';
 *         this.checked = this.checked;
 *         this.firstChild.addEventListener('click', () => {
 *           this.checked = !this.checked;
 *           this.dispatchEvent(new Event('change'));
 *         });
 *       }
 *       get checked() {
 *         return !!this._checked;
 *       }
 *       set checked(checked) {
 *         this._checked = checked;
 *         if (this.firstChild) this.firstChild.textContent = checked ? 'ON' : 'OFF';
 *       }
 *     });
 *
 *     angular.module('ngModelPropExample', [])
 *       .controller('ExampleController', ['$scope', function($scope) {
 *         $scope.files = [];
 *         $scope.on = true;
 *       }]);
 *   </file>
 *   <file name="e2e.spec.js" type="e2e">
 *     test('should bind the files', async ({ page }) => {
 *       const input = page.locator('[ng-model="files"]');
 *       const required = page.getByText('Select at least one file.');
 *       await expect(required).toBeVisible();
 *
 *       await input.setInputFiles([
 *         { name: 'a.txt', mimeType: 'text/plain', buffer: Buffer.from('a') },
 *         { name: 'b.txt', mimeType: 'text/plain', buffer: Buffer.from('bcd') }
 *       ]);
 *       await expect(page.locator('li')).toHaveText(['a.txt (1 bytes)', 'b.txt (3 bytes)']);
 *       await expect(required).toBeHidden();
 *
 *       await page.getByRole('button', { name: 'Clear' }).click();
 *       await expect(page.locator('li')).toHaveCount(0);
 *       await expect(input).toHaveValue('');
 *       await expect(required).toBeVisible();
 *     });
 *
 *     test('should bind the custom element', async ({ page }) => {
 *       const button = page.locator('my-switch button');
 *       const on = page.locator('#on');
 *       await expect(button).toHaveText('ON');
 *
 *       await button.click();
 *       await expect(on).toHaveText('on = false');
 *
 *       await page.getByRole('button', { name: 'Toggle' }).click();
 *       await expect(button).toHaveText('ON');
 *     });
 *   </file>
 * </example>
 */
var ngModelPropDirective = [
  '$compile',
  function ($compile) {
    // Excludes `__proto__` and interpolations
    var PROPERTY_NAME_REGEXP = /^[a-z]\w*$/i;
    var FOCUS_EVENT_REGEXP = /^(focus(in|out)?|blur)$/;

    // The browser keeps this callback forever if the element is never defined. It must only reference `callback`,
    // which can be emptied, and not the element or the scope.
    function whenDefined(name, callback) {
      window.customElements.whenDefined(name).then(function () {
        if (callback.fn) callback.fn();
      });
    }

    return {
      restrict: 'A',
      require: 'ngModel',
      compile: function (tElement, tAttr) {
        var propName = tAttr.ngModelProp || 'value';

        if (!PROPERTY_NAME_REGEXP.test(propName)) {
          throw ngModelMinErr('badprop', "'{0}' is not a valid property name for ng-model-prop.", propName);
        }

        return {
          pre: function ngModelPropPreLink(scope, element, attr, ctrl) {
            var node = element[0];
            var nodeName = nodeName_(node);
            var isFile = nodeName === 'input' && lowercase(attr.type) === 'file';

            if (!isFile && (nodeName === 'input' || nodeName === 'textarea' || nodeName === 'select')) {
              throw ngModelMinErr(
                'nativeprop',
                'ng-model-prop is not supported on this element, ng-model already binds it. Element: {0}',
                startingTag(element)
              );
            }

            var sanitizer = $compile.$$getPropSanitizer(node, propName);
            var isEmpty = ctrl.$isEmpty;
            var registry = node.localName.indexOf('-') !== -1 && window.customElements;
            var isReady = false;
            var isWriting = false;
            // The last value that was written to the property, or taken from it
            var lastValue;
            // What the property returned at that moment, as elements can convert the value, e.g. `''` to `0`
            var lastRead;

            function setReady() {
              // An element that is not in the document may not be upgraded yet, even if it is defined.
              // Writing the property before the upgrade would hide the accessor of the class.
              if (registry) registry.upgrade(node);
              isReady = true;
            }

            function read() {
              if (!isFile) return node[propName];
              // The browser can change the `FileList` later
              var files = sliceArgs(node.files || []);
              return node.multiple ? files : files[0] || null;
            }

            function isSame(value, other) {
              return isFile && isArray(value) && isArray(other)
                ? value.length === other.length &&
                    value.every(function (file, index) {
                      return file === other[index];
                    })
                : simpleCompare(value, other);
            }

            function update(ev) {
              // Some elements fire an event when the property is written
              if (!isReady || isWriting) return;
              var value = read();
              var type = ev && ev.type;
              // Unlike other events, moving the focus does not mean that the user has chosen what is displayed
              if (isSame(value, lastValue) || (FOCUS_EVENT_REGEXP.test(type) && isSame(value, lastRead))) return;
              // The application can change the array of files that it gets
              lastValue = lastRead = isFile && isArray(value) ? value.slice() : value;
              ctrl.$setViewValue(value, type);
            }

            ctrl.$isEmpty = function (value) {
              return isEmpty(value) || (isArray(value) && !value.length) || (value === false && propName !== 'value');
            };

            ctrl.$render = function () {
              if (!isReady) return;
              var value = ctrl.$viewValue;
              if (isFile) {
                // This is the only change that browsers allow
                if (ctrl.$isEmpty(value)) node.value = '';
                lastValue = lastRead = read();
              } else {
                lastValue = sanitizer(propName === 'value' && (isUndefined(value) || value === null) ? '' : value);
                isWriting = true;
                try {
                  node[propName] = lastValue;
                } finally {
                  isWriting = false;
                }
                lastRead = read();
                // The property can return the string that it was given as another type, e.g. `TrustedHTML`
                if (/^\[object Trusted/.test(toString.call(lastValue)) && lastRead === String(lastValue))
                  lastValue = lastRead;
              }
            };

            element.on('input change', update);
            ctrl.$$readView = update;

            if (registry && !registry.get(node.localName)) {
              var callback = {
                fn: function () {
                  try {
                    setReady();
                    // `$viewValue` is `NaN` until the first digest, which will render
                    if (!isNumberNaN(ctrl.$viewValue)) ctrl.$render();
                  } catch (e) {
                    ctrl.$$exceptionHandler(e);
                  }
                }
              };
              scope.$on('$destroy', function () {
                callback.fn = null;
              });
              whenDefined(node.localName, callback);
            } else {
              setReady();
            }
          }
        };
      }
    };
  }
];
