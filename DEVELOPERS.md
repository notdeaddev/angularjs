# Developing AngularJS

- [Development setup](#setup)
- [Running tests](#tests)
- [Coding Rules](#rules)
- [Commit messages](#commits)
- [Writing Documentation](#documentation)

## <a name="setup"></a> Development setup

You need [Git](https://git-scm.com/) and [Node.js](https://nodejs.org/), in the version of [.nvmrc](.nvmrc) (22.13
is the minimum).

```shell
git clone https://github.com/<your GitHub name>/angularjs.git
cd angularjs
git remote add upstream https://github.com/notdeaddev/angularjs.git
npm ci --ignore-scripts
npx playwright install chromium
npm run build
```

The last command creates everything in `build/`:

- `angular.js`, `angular-route.js`, etc., with their `.min.js` files and source maps
- `angular-csp.css` and `i18n/`
- `version.json` and `errors.json`, which the documentation uses

The version comes from `package.json`. The build is a release if the current commit has the tag of this version, and
a snapshot otherwise.

| Command                 | What it does                                                                       |
| ----------------------- | ---------------------------------------------------------------------------------- |
| `npm run build`         | Builds AngularJS in `build/`                                                       |
| `npm run docs`          | The same, then builds the web site in `build/docs/`                                |
| `npm run package`       | The same as `build`, then creates the npm packages in `build/packages/`            |
| `npm test`              | Builds, then runs all the unit tests at the same time                              |
| `npm run test:packages` | Installs the npm packages in an application, and checks that it works in a browser |
| `npm run test:e2e`      | Runs the end-to-end tests                                                          |
| `npm run lint`          | Runs ESLint, and checks that `angularFiles.js` lists all the source files          |
| `npm run prettier`      | Formats the code                                                                   |

## <a name="tests"></a> Running tests

### <a name="unit-tests"></a> Unit tests

The unit tests use [Jasmine](https://jasmine.github.io/), in headless browsers that
[Playwright](https://playwright.dev/) starts.

`npm test` runs all these suites, and tells which ones failed:

| Suite                                                                | What it tests                                              |
| -------------------------------------------------------------------- | ---------------------------------------------------------- |
| `test:jqlite`                                                        | The sources, with jqLite                                   |
| `test:jquery-4`, `test:jquery`, `test:jquery-2.2`, `test:jquery-2.1` | The sources, with each supported version of jQuery         |
| `test:modules`                                                       | The modules (`ngRoute`, etc.), with the built `angular.js` |
| `test:modules-ngAnimate`, `test:modules-ngMock`                      | The modules that cannot be loaded together with the others |
| `test:docs`                                                          | The application of the web site                            |
| `test:node`                                                          | `$q` with the Promises/A+ tests, and the i18n scripts      |

While you work, run one suite, and only the specs whose name contains some text:

```shell
npm run test:jqlite -- "ngRepeat"
```

The suites that test the modules use the files in `build/`: run `npm run build` when you change the sources.

To debug, add `--serve` and open the URL that it prints in any browser. Click on a spec to run it alone.

```shell
npm run test:jqlite -- --serve
```

By default, the tests run in the Chromium of Playwright. Two environment variables change this:

- `TEST_BROWSER=firefox` runs them in Firefox (install it with `npx playwright install firefox`)
- `CHROME_BIN=<path>` uses your own Chrome

### <a name="e2e-tests"></a> End-to-end tests

The end-to-end tests use Playwright too. They test the fixtures in `test/e2e/`, the examples of the documentation,
and the web site, which must be built first:

```shell
npm run docs
npm run test:e2e
```

## <a name="rules"></a> Coding Rules

To ensure consistency throughout the source code, keep these rules in mind as you are working:

- All features or bug fixes **must be tested** by one or more [specs][unit-testing].
- All public API methods **must be documented** with ngdoc, an extended version of jsdoc (we added
  support for markdown and templating via @ngdoc tag). To see how we document our APIs, please check
  out the existing source code and see the section about [writing documentation](#documentation)
- [Prettier](https://prettier.io/) formats the code: run `npm run prettier`, and do not format by hand.
- The library runs without a transpiler and is distributed as **ES5**: do not use newer syntax or APIs in `src/`.
- With the exceptions listed below, we follow the rules contained in
  [Google's JavaScript Style Guide][js-style-guide]:
  - **Do not use namespaces**: Instead, wrap the entire AngularJS code base in an anonymous
    closure and export our API explicitly rather than implicitly.
  - Instead of complex inheritance hierarchies, we **prefer simple objects**. We use prototypal
    inheritance only when absolutely necessary.
  - We **love functions and closures** and, whenever possible, prefer them over objects.
  - To write concise code that can be better minified, we **use aliases internally** that map to
    the external API. See our existing code to see what we mean.
  - We **don't go crazy with type annotations** for private internal APIs unless it's an internal
    API that is used throughout AngularJS. The best guidance is to do what makes the most sense.

### Specific topics

#### Provider configuration

When adding configuration (options) to [providers][docs.provider], we follow a special pattern.

- for each option, add a `method` that ...
  - works as a getter and returns the current value when called without argument
  - works as a setter and returns itself for chaining when called with argument
  - for boolean options, uses the naming scheme `<option>Enabled([enabled])`
- non-primitive options (e.g. objects) should be copied or the properties assigned explicitly to a
  new object so that the configuration cannot be changed during runtime.

For a boolean config example, see [`$compileProvider#debugInfoEnabled`][code.debugInfoEnabled]

For an object config example, see [`$location.html5Mode`][code.html5Mode]

#### Throwing errors

User-facing errors should be thrown with [`minErr`][code.minErr], a special error function that provides
errors ids, templated error messages, and adds a link to a detailed error description.

The `$compile:badrestrict` error is a good example for a well-defined `minErr`:
[code][code.badrestrict] and [description][docs.badrestrict]. The build fails if an error has no page in
`docs/content/error/<module>/<code>.ngdoc`.

## <a name="commits"></a> Commit messages

The messages follow the [Conventional Commits](https://www.conventionalcommits.org/) format. They make the history
readable, and they are the source of the change log.

### Commit Message Format

Each commit message consists of a **header**, a **body** and a **footer**. The header has a special
format that includes a **type**, a **scope** and a **subject**:

```
<type>(<scope>): <subject>
<BLANK LINE>
<body>
<BLANK LINE>
<footer>
```

The **header** is mandatory and the **scope** of the header is
optional, but recommended.

Any line of the commit message cannot be longer than 100 characters! This allows the message to be easier
to read on GitHub as well as in various git tools.

### Revert

If the commit reverts a previous commit, it should begin with `revert: `, followed by the header
of the reverted commit.
In the body it should say: `This reverts commit <hash>.`, where the hash is the SHA of the commit
being reverted.

### Type

Must be one of the following:

- **feat**: A new feature
- **fix**: A bug fix
- **docs**: Documentation only changes
- **style**: Changes that do not affect the meaning of the code (white-space, formatting, missing
  semi-colons, etc)
- **refactor**: A code change that neither fixes a bug nor adds a feature
- **perf**: A code change that improves performance
- **test**: Adding missing or correcting existing tests
- **build**: Changes to the build, the packages or the dependencies
- **ci**: Changes to the GitHub workflows
- **chore**: Any other change that does not affect the library

### Scope

The scope could be anything specifying place of the commit change. For example `$location`,
`$browser`, `$compile`, `$rootScope`, `ngHref`, `ngClick`, `ngView`, etc...

You can use `*` when the change affects more than a single scope.

### Subject

The subject contains succinct description of the change:

- use the imperative, present tense: "change" not "changed" nor "changes"
- don't capitalize first letter
- no dot (.) at the end

### Body

Just as in the **subject**, use the imperative, present tense: "change" not "changed" nor "changes".
The body should include the motivation for the change and contrast this with previous behavior.

### Footer

The footer should contain any information about **Breaking Changes** and is also the place to
[reference GitHub issues that this commit closes][closing-issues].

**Breaking Changes** should start with the word `BREAKING CHANGE:` with a space or two newlines.
The rest of the commit message is then used for this.

## <a name="documentation"></a> Writing Documentation

The AngularJS project uses a form of [jsdoc](https://jsdoc.app/) called ngdoc for all of its code
documentation.

This means that all the docs are stored inline in the source code and so are kept in sync as it
changes.

There is also extra content (the developer guide, error pages, the tutorial,
and miscellaneous pages) that live inside the AngularJS repository as markdown files.

This means that since we generate the documentation from the source code, we can easily provide
version-specific documentation by simply checking out a version of AngularJS and running the build.

Extracting the source code documentation, processing and building the docs is handled by the
documentation generation tool [Dgeni][dgeni].

### Building and viewing the docs locally

```shell
npm run docs
node test/e2e/server.js
```

Then open http://localhost:8000/. This serves `build/docs/` like GitHub Pages does.

### Writing jsdoc

The ngdoc utility has basic support for many of the standard jsdoc directives. But in particular it
is interested in the following block tags:

- `@name name` - the name of the ngdoc document
- `@param {type} name description` - describes a parameter of a function
- `@returns {type} description` - describes what a function returns
- `@requires` - normally indicates that a JavaScript module is required; in an Angular service it is
  used to describe what other services this service relies on
- `@property` - describes a property of an object
- `@description` - used to provide a description of a component in markdown
- `@link` - specifies a link to a URL or a type in the API reference.
  Links to the API have the following structure:
  - the module namespace, followed by `.` (optional, default `ng`)
  - the `@ngdoc` type (see below), followed by `:` (optional, automatically inferred)
  - the name
  - the method, property, or anchor (optional)
  - the display name

  For example: `{@link ng.type:$rootScope.Scope#$new Scope.$new()}`.

- `@example` - specifies an example. This can be a simple code block, or a
  [runnable example](#the-example-tag).
- `@deprecated` - specifies that the following code is deprecated and should not be used.
  In The AngularJS docs, there are two specific patterns which can be used to further describe
  the deprecation: `sinceVersion="<version>"` and `removeVersion="<version>"`

The `type` in `@param` and `@returns` must be wrapped in `{}` curly braces, e.g. `{Object|Array}`.
Parameters can be made optional by _either_ appending a `=` to the type, e.g. `{Object=}`, _or_ by
putting the `[name]` in square brackets.
Default values are only possible with the second syntax by appending `=<value>` to the parameter
name, e.g. `@param {boolean} [ownPropsOnly=false]`.

Descriptions can contain markdown formatting.

#### AngularJS-specific jsdoc directives

In addition to the standard jsdoc tags, there are a number that are specific to the Angular
code-base:

- `@ngdoc` - specifies the type of thing being documented. See below for more detail.
- `@eventType emit|broadcast` - specifies whether the event is emitted or broadcast
- `@usage` - shows how to use a `function` or `directive`. Is usually automatically generated.
- `@knownIssue` - adds info about known quirks, problems, or limitations with the API, and possibly,
  workarounds. This section is not for bugs.

The following are specific to directives:

- `@animations` - specifies the animations a directive supports
- `@multiElement` - specifies if a directive can span over multiple elements
- `@priority` - specifies a directive's priority
- `@restrict` - is extracted to show the usage of a directive. For example, for [E]lement,
  [A]ttribute, and [C]lass, use `@restrict ECA`
- `@scope` - specifies that a directive will create a new scope

### The `@ngdoc` Directive

This directive helps to specify the template used to render the item being documented. For instance,
a directive would have different properties to a filter and so would be documented differently. The
commonly used types are:

- `overview` - a general page (guide, api index)
- `provider` - AngularJS provider, such as `$compileProvider` or `$httpProvider`.
- `service` - injectable AngularJS service, such as `$compile` or `$http`.
- `object` - well defined object (often exposed as a service)
- `function` - function that will be available to other methods (such as a helper function within
  the ng module)
- `method` - method on an object/service/controller
- `property` - property on an object/service/controller
- `event` - AngularJS event that will propagate through the `$scope` tree.
- `directive` - AngularJS directive
- `filter` - AngularJS filter
- `error` - minErr error description

### General documentation with Markdown

Any text in tags can contain markdown syntax for formatting. Generally, you can use any markdown
feature.

#### Headings

Only use _h2_ headings and lower, as the page title is set in _h1_. Also make sure you follow the
heading hierarchy. This ensures correct table of contents are created.

#### Code blocks

In line code can be specified by enclosing the code in back-ticks (\`).
A block of multi-line code can be enclosed in triple back-ticks (\`\`\`) but it is formatted better
if it is enclosed in &lt;pre&gt;...&lt;/pre&gt; tags and the code lines themselves are indented.

### Writing runnable (live) examples and e2e tests

It is possible to embed examples in the documentation along with appropriate e2e tests. These
examples and scenarios will be converted to runnable code within the documentation. So it is
important that they work correctly. To ensure this, all these e2e scenarios are run as part of the
continuous integration tests.

If you are adding an example with an e2e test, you should [run the test locally](#e2e-tests) first
to ensure it passes. It is a
[Playwright test](https://playwright.dev/docs/writing-tests): use `test.only(...)` to run only your test,
but make sure you change it back to `test(...)` before committing.

#### The `<example>` tag

This tag identifies a block of HTML that will define a runnable example. It can take the following
attributes:

- `animations` - if set to `true` then this example uses ngAnimate.
- `deps` - Semicolon-separated list of additional angular module files to be loaded,
  e.g. `angular-animate.js`
- `name` - every example should have a name. It should start with the component, e.g directive name,
  and not contain whitespace
- `module` - the name of the app module as defined in the example's JavaScript

Within this tag we provide `<file>` tags that specify what files contain the example code.

```
<example
  module="angularAppModule"
  name="exampleName"
  deps="angular-animate.js;angular-route.js"
  animations="true">
  ...
  <file name="index.html">...</file>
  <file name="script.js">...</file>
  <file name="animations.css">...</file>
  <file name="e2e.spec.js" type="e2e">...</file>
  ...
</example>
```

You can see an example of a well-defined example [in the `ngRepeat` documentation][code.ngRepeat-example].

[closing-issues]: https://docs.github.com/en/issues/tracking-your-work-with-issues/using-issues/linking-a-pull-request-to-an-issue
[code.badrestrict]: src/ng/compile.js
[code.debugInfoEnabled]: src/ng/compile.js
[code.html5Mode]: src/ng/location.js
[code.minErr]: src/minErr.js
[code.ngRepeat-example]: src/ng/directive/ngRepeat.js
[dgeni]: https://github.com/angular/dgeni
[docs.badrestrict]: docs/content/error/$compile/badrestrict.ngdoc
[docs.provider]: https://angularjs.notdead.dev/api/auto/service/$provide#provider
[js-style-guide]: https://google.github.io/styleguide/jsguide.html
[unit-testing]: https://angularjs.notdead.dev/guide/unit-testing
