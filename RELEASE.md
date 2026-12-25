# Releasing AngularJS

The [release workflow](.github/workflows/release.yml) does the work when a version tag is pushed: it tests and
builds AngularJS, creates the GitHub release with a zip file and the Subresource Integrity hashes, publishes the
npm packages, and deploys the web site.

## Steps

1. In a pull request, set the new `version` with `npm version --no-git-tag-version <version>`, and complete the
   entry of this version at the top of [CHANGELOG.md](CHANGELOG.md): it becomes the release notes.
2. Merge the pull request, and wait for CI to be green on `master`.
3. Optional: run the _Release_ workflow by hand, with _dry-run_ checked. It does everything but publish, but it cannot tell whether npm will accept the packages.
4. Tag the merged commit, and push the tag:

   ```shell
   git switch master && git pull
   git tag v<version>
   git push origin v<version>
   ```

5. Check the [GitHub release](https://github.com/notdeaddev/angularjs/releases), the
   [npm packages](https://www.npmjs.com/org/notdeaddev) and the [web site](https://angularjs.notdead.dev/).

The web site is only deployed with a release. To deploy it in between, run the _Deploy the web site_ workflow by hand:
built from a branch instead of a tag, it shows a snapshot version.

If a job fails, fix the cause and re-run the failed jobs: the versions already on npm are skipped. Never move a
tag, and never reuse a version number. If the version is broken, publish the next one and run
`npm deprecate` on the broken one.

## npm credentials

The packages belong to the `notdeaddev` organization on npm. The workflow has no token: each package has a
[trusted publisher](https://docs.npmjs.com/trusted-publishers), which allows `release.yml` of this repository to publish it.

For a new package, publish the first version by hand. Then set its trusted publisher, **less than 2 days before the next
release**, because npm deletes the ones that are not used in time. This needs npm 11.15 and an account with two-factor
authentication:

```shell
npm trust github @notdeaddev/<package> --file release.yml --repo notdeaddev/angularjs --allow-publish
```

Without a trusted publisher, the `npm` job fails, and the web site is not deployed. Re-run the failed jobs once it is there.

## By hand

This is what the workflow runs, on the tagged commit, for a user logged in to npm:

```shell
npm ci --ignore-scripts
npm test
npm run package
npm run test:packages
node scripts/publish.js --dry-run
node scripts/publish.js
```
