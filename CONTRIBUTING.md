# Contributing to AngularJS

Thank you for helping to keep AngularJS alive! Please follow our [Code of Conduct](CODE_OF_CONDUCT.md).

This fork exists for the applications that run on AngularJS today. What we want, in this order: security fixes,
compatibility with current browsers, bug fixes, better documentation. A change that breaks existing applications
needs a very good reason, such as security. For a new feature, open an issue first, or consider a third-party module.

## Questions

Issues are for bugs. For help with your application, see the [documentation](https://angularjs.notdead.dev/) and
[Stack Overflow](https://stackoverflow.com/questions/tagged/angularjs).

## Vulnerabilities

Never report them in a public issue: see [SECURITY.md](SECURITY.md).

## Issues

Search the [existing issues](https://github.com/notdeaddev/angularjs/issues) first. A good report has:

- the versions of AngularJS and of the browsers
- a minimal example, online or in the issue, with the steps to reproduce the problem
- what you expect, and what happens instead, with a non-minified stack trace if there is an error
- whether it worked in a previous version, such as 1.8.3

The locales (`angular-i18n`) are generated from the [CLDR](https://cldr.unicode.org/), through the Closure Library:
report errors in the data there.

## Pull requests

1. Fork the repository, and [set up your environment](DEVELOPERS.md#setup).
2. Create a branch from `master`. Keep to one topic for each pull request.
3. Make your change, following our [coding rules](DEVELOPERS.md#rules), with
   [tests](DEVELOPERS.md#tests), and [documentation](DEVELOPERS.md#documentation) if you change a public API.
4. Check your work:

   ```shell
   npm run prettier
   npm run lint
   npm test
   ```

   If you change the documentation or its examples, also run `npm run docs` and `npm run test:e2e`.

5. Commit with a message that follows our [conventions](DEVELOPERS.md#commits), and open the pull request. CI runs
   all the tests again.

To fix a typo in the documentation, simply use the "Improve this Doc" button of the page.

By contributing, you agree to license your work under the [MIT license](LICENSE). There is no other agreement to
sign.
