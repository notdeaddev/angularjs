/* globals generateInputCompilerHelper: false */

describe('ngModelProp', function () {
  var helper = {},
    $compile,
    $rootScope,
    names = 0;

  beforeEach(
    module(function ($compileProvider, $exceptionHandlerProvider) {
      $compileProvider.addPropertySecurityContext('ng-model-prop-spec-html', 'checked', 'html');
      $exceptionHandlerProvider.mode('log');
    })
  );

  generateInputCompilerHelper(helper);

  beforeEach(inject(function (_$compile_, _$rootScope_) {
    $compile = _$compile_;
    $rootScope = _$rootScope_;
  }));

  function newName() {
    return 'ng-model-prop-spec-' + ++names;
  }

  // Defines an element with the accessors `value` and `checked`, which log what is written
  function define(name) {
    function CustomElement() {
      var element = Reflect.construct(HTMLElement, [], CustomElement);
      element.log = [];
      return element;
    }
    CustomElement.prototype = Object.create(HTMLElement.prototype, {
      value: accessor('_value'),
      checked: accessor('_checked')
    });
    window.customElements.define(name, CustomElement);
    return name;
  }

  function accessor(key) {
    return {
      configurable: true,
      get: function () {
        return this[key];
      },
      set: function (value) {
        this[key] = value;
        this.log.push(value);
      }
    };
  }

  function compile(name, attrs) {
    return helper.compileInput('<' + name + ' name="alias" ng-model="value" ' + attrs + '></' + name + '>');
  }

  // To compile several inputs in a spec
  function compileInChildScope(html, model) {
    var scope = $rootScope.$new();
    var elm = helper.compileInput(html, null, scope);
    scope.value = model;
    scope.$apply();
    scope.$destroy();
    helper.dealoc();
    return elm;
  }

  function userSets(elm, prop, value) {
    elm[0][prop] = value;
    browserTrigger(elm, 'input');
    browserTrigger(elm, 'change');
  }

  function errors() {
    var errors;
    inject(function ($exceptionHandler) {
      errors = $exceptionHandler.errors;
    });
    return errors;
  }

  function lastError() {
    var error = errors()[errors().length - 1];
    return isArray(error) ? error[0] : error;
  }

  describe('on a custom element', function () {
    it('should do nothing without the attribute', function () {
      var elm = compile(define(newName()), '');
      $rootScope.$apply('value = "a"');
      expect(elm[0].log).toEqual([]);

      userSets(elm, 'value', 'b');
      expect($rootScope.value).toBe('a');
    });

    it('should bind the property `value`', function () {
      var elm = compile(define(newName()), 'ng-model-prop');
      $rootScope.$apply('value = "a"');
      expect(elm[0].value).toBe('a');

      userSets(elm, 'value', 'b');
      expect($rootScope.value).toBe('b');
      expect(elm).toBeDirty();
    });

    it('should write an empty model as an empty string', function () {
      var elm = compile(define(newName()), 'ng-model-prop');
      expect(elm[0].value).toBe('');

      $rootScope.$apply('value = 0');
      expect(elm[0].value).toBe(0);

      $rootScope.$apply('value = null');
      expect(elm[0].value).toBe('');
    });

    it('should bind the named property', function () {
      var elm = compile(define(newName()), 'ng-model-prop="checked"');
      expect(elm[0].log).toEqual([undefined]);

      $rootScope.$apply('value = true');
      expect(elm[0].checked).toBe(true);
      expect(elm[0].value).toBeUndefined();

      userSets(elm, 'checked', false);
      expect($rootScope.value).toBe(false);
    });

    it('should leave a native boolean property and its attribute off when the model is undefined', function () {
      var elm = helper.compileInput('<div ng-model="value" ng-model-prop="hidden"></div>');
      expect(elm[0].hidden).toBe(false);
      expect(elm[0].hasAttribute('hidden')).toBe(false);
    });

    it('should update the model once per user action', function () {
      $rootScope.changed = jasmine.createSpy('changed');
      var elm = compile(define(newName()), 'ng-model-prop ng-change="changed()"');

      userSets(elm, 'value', 'a');
      expect($rootScope.changed).toHaveBeenCalledOnce();

      browserTrigger(elm, 'change');
      expect($rootScope.changed).toHaveBeenCalledOnce();
    });

    it('should stay pristine if an event does not change the property', function () {
      var elm = compile(define(newName()), 'ng-model-prop ng-model-options="{updateOn: \'change blur\'}"');
      browserTrigger(elm, 'change');
      browserTrigger(elm, 'blur');

      expect($rootScope.value).toBeUndefined();
      expect(elm).toBePristine();
      expect($rootScope.form.alias.$touched).toBe(true);
    });

    it('should stay pristine if the element fires an event when the property is written', function () {
      var name = define(newName());
      var elm = compile(name, 'ng-model-prop');
      Object.defineProperty(elm[0], 'value', {
        get: function () {
          return this._value;
        },
        set: function (value) {
          this._value = value;
          browserTrigger(this, 'change');
        }
      });
      $rootScope.$apply('value = "a"');
      $rootScope.$apply('value = undefined');

      expect($rootScope.value).toBeUndefined();
      expect(elm).toBePristine();
      expect(errors()).toEqual([]);
    });

    it('should accept the value that the element displays for an empty model', function () {
      var elm = compile(
        define(newName()),
        'required ng-model-prop ng-model-options="{updateOn: \'default blur-change blur\'}"'
      );
      Object.defineProperty(elm[0], 'value', {
        get: function () {
          return this._value || 0;
        },
        set: function (value) {
          this._value = value;
        }
      });
      $rootScope.$apply('value = "a"');

      ['change', 'blur-change'].forEach(function (event) {
        $rootScope.$apply('value = undefined');
        browserTrigger(elm, 'blur');
        expect($rootScope.value).toBeUndefined();

        // The user chooses 0
        elm[0].dispatchEvent(new CustomEvent(event));
        expect($rootScope.value).toBe(0);
        expect(elm).toBeValid();
      });
    });

    it('should support models without a prototype', function () {
      var elm = compile(define(newName()), 'ng-model-prop');
      Object.defineProperty(elm[0], 'value', {
        get: valueFn('text'),
        set: function (value) {
          this.written = value;
        }
      });
      $rootScope.value = Object.create(null);
      $rootScope.$apply();
      expect(elm[0].written).toBe($rootScope.value);
      expect(errors()).toEqual([]);
    });

    it('should accept a value that the element has converted later', function () {
      var elm = compile(define(newName()), 'ng-model-prop');
      var options = [];
      // Like a `<select>` that gets its options after the model
      Object.defineProperty(elm[0], 'value', {
        get: function () {
          return options.indexOf(this._value) === -1 ? '' : this._value;
        },
        set: function (value) {
          this._value = value;
        }
      });
      $rootScope.$apply('value = "a"');
      options.push('a');
      expect(elm[0].value).toBe('a');

      userSets(elm, 'value', '');
      expect($rootScope.value).toBe('');
    });

    it('should render the value that `ng-change` assigns', function () {
      var elm = compile(define(newName()), 'ng-model-prop ng-change="value = \'b\'"');
      userSets(elm, 'value', 'a');
      expect(elm[0].value).toBe('b');
    });

    it('should support models with a getter/setter', function () {
      var value = 'a';
      $rootScope.value = function (newValue) {
        return arguments.length ? (value = newValue) : value;
      };
      var elm = compile(define(newName()), 'ng-model-prop ng-model-options="{getterSetter: true}"');
      expect(elm[0].value).toBe('a');

      userSets(elm, 'value', 'b');
      expect(value).toBe('b');
    });

    it('should support `required`', function () {
      var elm = compile(define(newName()), 'ng-model-prop required');
      expect(elm).toBeInvalid();

      userSets(elm, 'value', ['a']);
      expect(elm).toBeValid();

      userSets(elm, 'value', []);
      expect($rootScope.form.alias.$error.required).toBe(true);

      userSets(elm, 'value', false);
      expect(elm).toBeValid();
    });

    it('should support `ng-required` with a boolean property', function () {
      var elm = compile(define(newName()), 'ng-model-prop="checked" ng-required="required"');
      $rootScope.$apply('value = false');
      expect(elm).toBeValid();

      $rootScope.$apply('required = true');
      expect($rootScope.form.alias.$error.required).toBe(true);

      userSets(elm, 'checked', true);
      expect(elm).toBeValid();
    });

    describe('with ngModelOptions', function () {
      it('should read the property on the `updateOn` events', function () {
        var elm = compile(define(newName()), 'ng-model-prop ng-model-options="{updateOn: \'my-change\'}"');

        userSets(elm, 'value', 'a');
        expect($rootScope.value).toBeUndefined();

        elm[0].value = 'b';
        elm[0].dispatchEvent(new CustomEvent('my-change'));
        expect($rootScope.value).toBe('b');
      });

      it('should update the model when an `updateOn` event is also a default event', function () {
        $rootScope.changed = jasmine.createSpy('changed');
        var elm = compile(
          define(newName()),
          'ng-model-prop ng-change="changed()" ng-model-options="{updateOn: \'default change my-change\'}"'
        );
        elm[0].value = 'a';
        browserTrigger(elm, 'change');
        elm[0].dispatchEvent(new CustomEvent('my-change'));

        expect($rootScope.value).toBe('a');
        expect($rootScope.changed).toHaveBeenCalledOnce();
      });

      it('should read the property on the events of `$overrideModelOptions`', function () {
        var elm = compile(define(newName()), 'ng-model-prop');
        $rootScope.form.alias.$overrideModelOptions({ updateOn: 'my-change' });

        elm[0].value = 'a';
        elm[0].dispatchEvent(new CustomEvent('my-change'));
        expect($rootScope.value).toBe('a');
      });

      it('should support `debounce`', inject(function ($timeout) {
        var elm = compile(
          define(newName()),
          'ng-model-prop ng-model-options="{updateOn: \'default blur\', debounce: {default: 100, blur: 0}}"'
        );
        userSets(elm, 'value', 'a');
        expect($rootScope.value).toBeUndefined();
        $timeout.flush(100);
        expect($rootScope.value).toBe('a');

        userSets(elm, 'value', 'b');
        expect($rootScope.value).toBe('a');
        browserTrigger(elm, 'blur');
        expect($rootScope.value).toBe('b');
      }));

      it('should support a `debounce` for each event', function () {
        var elm = compile(define(newName()), 'ng-model-prop ng-model-options="{debounce: {default: 100, change: 0}}"');
        elm[0].value = 'a';
        browserTrigger(elm, 'input');
        expect($rootScope.value).toBeUndefined();

        elm[0].value = 'b';
        browserTrigger(elm, 'change');
        expect($rootScope.value).toBe('b');
      });

      it('should support `$rollbackViewValue`', function () {
        var elm = compile(define(newName()), 'ng-model-prop ng-model-options="{updateOn: \'blur\'}"');
        $rootScope.$apply('value = "a"');

        userSets(elm, 'value', 'b');
        $rootScope.form.alias.$rollbackViewValue();
        expect(elm[0].value).toBe('a');

        browserTrigger(elm, 'blur');
        expect($rootScope.value).toBe('a');
        expect(elm).toBePristine();
      });
    });

    describe('that is not upgraded yet', function () {
      it('should wait for the definition', async function () {
        var name = newName();
        var elm = compile(name, 'ng-model-prop');
        $rootScope.$apply('value = "a"');
        browserTrigger(elm, 'change');
        expect(elm[0].hasOwnProperty('value')).toBe(false);
        expect($rootScope.value).toBe('a');

        define(name);
        await window.customElements.whenDefined(name);
        expect(elm[0].hasOwnProperty('value')).toBe(false);
        expect(elm[0].log).toEqual(['a']);

        userSets(elm, 'value', 'b');
        expect($rootScope.value).toBe('b');
      });

      it('should not write before the first digest', async function () {
        var name = newName();
        var elm = $compile('<' + name + ' ng-model="value" ng-model-prop></' + name + '>')($rootScope);
        define(name);
        await window.customElements.whenDefined(name);
        expect(elm[0].log).toEqual([]);

        $rootScope.$apply('value = "a"');
        expect(elm[0].log).toEqual(['a']);
        dealoc(elm);
      });

      it('should not write after the scope is destroyed', async function () {
        var name = newName();
        var scope = $rootScope.$new();
        var elm = $compile('<' + name + ' ng-model="value" ng-model-prop></' + name + '>')(scope);
        scope.$apply('value = "a"');
        scope.$destroy();

        define(name);
        await window.customElements.whenDefined(name);
        window.customElements.upgrade(elm[0]);
        expect(elm[0].log).toEqual([]);
        dealoc(elm);
      });

      it('should upgrade a defined element that is not in the document', function () {
        var name = newName();
        var elm = jqLite('<' + name + ' ng-model="value" ng-model-prop></' + name + '>');
        define(name);
        expect(elm[0].log).toBeUndefined();

        $compile(elm)($rootScope);
        $rootScope.$apply('value = "a"');
        expect(elm[0].hasOwnProperty('value')).toBe(false);
        expect(elm[0].log).toEqual(['a']);
        dealoc(elm);
      });

      it('should pass errors to `$exceptionHandler`', async function () {
        var name = newName();
        compile(name, 'ng-model-prop="innerHTML"');
        $rootScope.$apply('value = "<b>a</b>"');
        expect(errors()).toEqual([]);

        define(name);
        await window.customElements.whenDefined(name);
        await Promise.resolve();
        expect(errors().length).toBe(1);
        expect(errors()[0]).toEqualMinErr('$sce', 'unsafe');
      });
    });
  });

  describe('on a file input', function () {
    var file1 = new File(['1'], '1.txt'),
      file2 = new File(['2'], '2.txt');

    function userSelects(elm, files) {
      var transfer = new DataTransfer();
      files.forEach(function (file) {
        transfer.items.add(file);
      });
      elm[0].files = transfer.files;
      browserTrigger(elm, 'input');
      browserTrigger(elm, 'change');
    }

    function compileFile(attrs) {
      return helper.compileInput('<input type="file" name="alias" ng-model="value" ' + attrs + '>');
    }

    it('should do nothing without the attribute', function () {
      var elm = compileFile('');
      userSelects(elm, [file1]);
      expect($rootScope.value).toBeUndefined();
    });

    it('should bind the selected file', function () {
      $rootScope.changed = jasmine.createSpy('changed');
      var elm = compileFile('ng-model-prop ng-change="changed()"');
      expect($rootScope.value).toBeUndefined();

      userSelects(elm, [file1]);
      expect($rootScope.value).toBe(file1);
      expect($rootScope.changed).toHaveBeenCalledOnce();

      userSelects(elm, []);
      expect($rootScope.value).toBe(null);
      expect($rootScope.changed).toHaveBeenCalledTimes(2);
    });

    it('should bind an array with `multiple`', function () {
      $rootScope.changed = jasmine.createSpy('changed');
      var elm = compileFile(
        'multiple ng-model-prop ng-change="changed()" ng-model-options="{updateOn: \'default blur\'}"'
      );

      userSelects(elm, [file1, file2]);
      var value = $rootScope.value;
      expect(isArray(value)).toBe(true);
      expect(value.length).toBe(2);
      expect(value[0]).toBe(file1);
      expect(value[1]).toBe(file2);

      browserTrigger(elm, 'blur');
      expect($rootScope.value).toBe(value);
      expect($rootScope.changed).toHaveBeenCalledOnce();

      userSelects(elm, [file2]);
      expect($rootScope.value).not.toBe(value);
      expect(value.length).toBe(2);
      expect($rootScope.value[0]).toBe(file2);
    });

    it('should update once if the application changes the array', function () {
      $rootScope.queue = [];
      $rootScope.changed = function () {
        while ($rootScope.value.length) $rootScope.queue.push($rootScope.value.shift());
      };
      var elm = compileFile(
        'multiple ng-model-prop ng-change="changed()" ng-model-options="{updateOn: \'default blur\'}"'
      );
      userSelects(elm, [file1, file2]);
      browserTrigger(elm, 'blur');
      expect($rootScope.queue).toEqual([file1, file2]);
    });

    it('should support an interpolated `type`', function () {
      $rootScope.type = 'file';
      helper.compileInput('<input type="{{type}}" name="alias" required ng-model="value" ng-model-prop>');
      expect(errors()).toEqual([]);
      expect($rootScope.form.alias.$error.required).toBe(true);
    });

    it('should clear the input when the model is empty, and accept the same file again', function () {
      ['', 'multiple'].forEach(function (multiple) {
        var elm = compileFile('ng-model-prop ' + multiple);
        [null, [], '', undefined].forEach(function (empty) {
          userSelects(elm, [file1]);
          expect(multiple ? $rootScope.value[0] : $rootScope.value).toBe(file1);

          $rootScope.value = empty;
          $rootScope.$apply();
          expect(elm[0].files.length).toBe(0);
          expect($rootScope.value).toBe(empty);
        });
      });
    });

    it('should not change the input for another model', function () {
      var elm = compileFile('ng-model-prop');
      userSelects(elm, [file1]);

      $rootScope.value = file2;
      $rootScope.$apply();
      expect(elm[0].files[0]).toBe(file1);
      expect($rootScope.value).toBe(file2);
      expect(errors()).toEqual([]);
    });

    it('should support `required`', function () {
      var elm = compileFile('multiple required ng-model-prop');
      expect($rootScope.form.alias.$error.required).toBe(true);

      userSelects(elm, [file1]);
      expect(elm).toBeValid();

      userSelects(elm, []);
      expect($rootScope.form.alias.$error.required).toBe(true);
      expect(elm).toBeDirty();
    });
  });

  it('should throw on the elements that `ngModel` already binds', function () {
    [
      '<input ng-model="value" ng-model-prop>',
      '<input type="checkbox" ng-model="value" ng-model-prop="checked">',
      '<textarea ng-model="value" ng-model-prop></textarea>',
      '<select ng-model="value" ng-model-prop></select>'
    ].forEach(function (html, index) {
      compileInChildScope(html, 'a');
      expect(errors().length).toBe(index + 1);
      expect(lastError()).toEqualMinErr('ngModel', 'nativeprop');
    });
  });

  describe('security', function () {
    it('should reject invalid names and interpolations', function () {
      $rootScope.prop = 'title';
      ['__proto__', 'a.b', 'inner-html', '{{prop}}', '{{::prop}}'].forEach(function (name, index) {
        var elm = compileInChildScope('<div ng-model="value" ng-model-prop="' + name + '"></div>', { a: 1 });
        expect(errors().length).toBe(index + 1);
        expect(lastError()).toEqualMinErr('ngModel', 'badprop');

        expect(elm[0].title).toBe('');
        expect(elm[0] instanceof HTMLElement).toBe(true);
      });
    });

    it('should reject the event handlers', function () {
      ['onclick', 'onerror', 'formaction'].forEach(function (name, index) {
        compileInChildScope('<div ng-model="value" ng-model-prop="' + name + '"></div>', 'alert(1)');
        expect(errors().length).toBe(index + 1);
        expect(lastError()).toEqualMinErr('$compile', 'nodomevents');
      });
    });

    it('should require trusted values in the same contexts as `ng-prop-*`', function () {
      [
        ['div', 'innerHTML'],
        ['div', 'outerHTML'],
        ['div', 'style'],
        ['iframe', 'srcdoc'],
        ['iframe', 'src', 'insecurl'],
        ['button', 'formAction', 'insecurl'],
        ['script', 'text'],
        ['object', 'data', 'insecurl']
      ].forEach(function (args, index) {
        compileInChildScope(
          '<' + args[0] + ' ng-model="value" ng-model-prop="' + args[1] + '"></' + args[0] + '>',
          'http://example.com/untrusted'
        );
        expect(errors().length).toBe(index + 1);
        expect(lastError()).toEqualMinErr('$sce', args[2] || 'unsafe');
      });
    });

    it('should write trusted values', inject(function ($sce) {
      var elm = helper.compileInput('<div ng-model="value" ng-model-prop="innerHTML"></div>');
      var trusted = ($rootScope.value = $sce.trustAsHtml('<b>a</b>'));
      $rootScope.$apply();
      expect(elm.html()).toBe('<b>a</b>');

      browserTrigger(elm, 'change');
      expect($rootScope.value).toBe(trusted);
      expect(elm).toBePristine();
    }));

    it('should sanitize URLs', function () {
      var elm = helper.compileInput('<a ng-model="value" ng-model-prop="href"></a>');
      $rootScope.$apply('value = "javascript:doEvilStuff()"');
      expect(elm[0].getAttribute('href')).toBe('unsafe:javascript:doEvilStuff()');
    });

    it('should use the contexts of `addPropertySecurityContext`', function () {
      var elm = compile(define('ng-model-prop-spec-html'), 'ng-model-prop="checked"');
      $rootScope.$apply('value = "<b>a</b>"');
      expect(lastError()).toEqualMinErr('$sce', 'unsafe');
      expect(elm[0].checked).toBeUndefined();
    });
  });
});
