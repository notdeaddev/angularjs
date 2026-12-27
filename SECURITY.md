# Security Policy

## Supported versions

| Version         | Supported                                                            |
| --------------- | -------------------------------------------------------------------- |
| 1.10.x          | Yes: the fixes are in the latest 1.10.x version                      |
| 1.9.x and older | No: [upgrade to 1.10](https://angularjs.notdead.dev/guide/migration) |

This is an independent community fork. The `angular` packages of the original project, on npm and on the Google
CDN, stop at version 1.8.3 and do not have these fixes.

## Reporting a vulnerability

**Do not open a public issue.** Report the vulnerability privately with a
[GitHub security advisory](https://github.com/notdeaddev/angularjs/security/advisories/new). Please include:

- the affected versions and packages
- a minimal page that shows the problem, and the browsers where it works
- what an attacker needs to control, and what they gain

We will publish the advisory together with the version that fixes it, and credit you unless you prefer otherwise.
This is volunteer work: there is no guaranteed response time, and no bounty.

Before reporting, note that AngularJS expressions are not a sandbox. An application that lets untrusted users
write its templates or its expressions is vulnerable by design: see the
[security guide](https://angularjs.notdead.dev/guide/security).

## Fixed vulnerabilities

The [changelog](CHANGELOG.md) lists the vulnerabilities, with their CVE numbers, that each version fixes. The entry
of version 1.9.0 covers the known vulnerabilities of AngularJS 1.8.3.
