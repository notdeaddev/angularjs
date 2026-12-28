# AngularJS, not dead

[![CI](https://github.com/notdeaddev/angularjs/actions/workflows/ci.yml/badge.svg?branch=master)](https://github.com/notdeaddev/angularjs/actions/workflows/ci.yml)

AngularJS lets you write client-side web applications as if you had a smarter browser. HTML is your template
language, two-way data binding keeps the view and the model in sync, and dependency injection makes the whole
thing easy to structure and to test.

Google ended the support of AngularJS in January 2022, and its last version is 1.8.3. **This is an independent community
fork that keeps it maintained**: security fixes, current browsers, current tools, and the same API. It is free,
under the original MIT license. It is not affiliated with, or endorsed by, Google.

**Web site and documentation: https://angularjs.notdead.dev/**

- [Developer guide](https://angularjs.notdead.dev/guide)
- [API reference](https://angularjs.notdead.dev/api)
- [Tutorial](https://angularjs.notdead.dev/tutorial)
- [Error reference](https://angularjs.notdead.dev/error)

## Use it

### In an existing application

Install the packages under their original names. Neither your code nor the third-party modules need to change:

```shell
npm install angular@npm:@notdeaddev/angular
```

Do the same, with the same version, for each AngularJS package that you use, such as
`angular-route@npm:@notdeaddev/angular-route`. Then read the
[migration guide](https://angularjs.notdead.dev/guide/migration).

### In a new application

```shell
npm install @notdeaddev/angular
```

```js
import angular from '@notdeaddev/angular';
```

### With a script tag

Any CDN that serves npm packages works:

```html
<script src="https://cdn.jsdelivr.net/npm/@notdeaddev/angular@1.10.0/angular.min.js"></script>
```

Each [GitHub release](https://github.com/notdeaddev/angularjs/releases) has the
[Subresource Integrity](https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Subresource_Integrity)
hashes of the files, and a zip file with all of them.

### Packages

`angular`, `angular-animate`, `angular-aria`, `angular-cookies`, `angular-i18n`, `angular-loader`,
`angular-message-format`, `angular-messages`, `angular-mocks`, `angular-resource`, `angular-route`,
`angular-sanitize` and `angular-touch`, all under the `@notdeaddev` scope.

## Supported versions

| Version         | Status                                                                          |
| --------------- | ------------------------------------------------------------------------------- |
| 1.10.x          | Supported                                                                       |
| 1.9.x and older | Not supported: [upgrade to 1.10](https://angularjs.notdead.dev/guide/migration) |

AngularJS supports the current versions of Chrome, Edge, Firefox and Safari, and jQuery 2.1 to 4.x, which is
optional.

To report a vulnerability, see [SECURITY.md](SECURITY.md).

## Contribute

- [CONTRIBUTING.md](CONTRIBUTING.md): report an issue or submit a change
- [DEVELOPERS.md](DEVELOPERS.md): build and test AngularJS, write its documentation
- [RELEASE.md](RELEASE.md): publish a release

## Credits

AngularJS was created by Miško Hevery and Adam Abrons, and developed at Google by the AngularJS team with
[hundreds of contributors](https://github.com/angular/angular.js/graphs/contributors). This fork is built on
their work.

[MIT license](LICENSE), Copyright (c) 2010-2020 Google LLC.
