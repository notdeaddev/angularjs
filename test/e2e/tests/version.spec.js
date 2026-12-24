const { test, expect } = require('@playwright/test');

test.describe('angular.version', () => {
  let version;

  test.beforeEach(async ({ page }) => {
    await page.goto('version/');
    version = await page.evaluate(() => window.angular.version);
  });

  test('should expose the current version as object', () => {
    expect(version).toEqual(expect.any(Object));
  });

  test('should contain property `full` (string)', () => {
    expect(version.full).toEqual(expect.any(String));
  });

  test('should contain property `major` (number)', () => {
    expect(version.major).toEqual(expect.any(Number));
  });

  test('should contain property `minor` (number)', () => {
    expect(version.minor).toEqual(expect.any(Number));
  });

  test('should contain property `dot` (number)', () => {
    expect(version.dot).toEqual(expect.any(Number));
  });

  test('should contain property `codeName` (string)', () => {
    expect(version.codeName).toEqual(expect.any(String));
  });

  test('should not contain "NG_VERSION_" in `codeName`', () => {
    expect(version.codeName).not.toMatch(/NG_VERSION_/);
  });

  test('\'s `full` property should start with `"major.minor.dot"`', () => {
    // We test for "starts with", because `full` is not always equal to `"major.minor.dot"`.
    // Possible formats: `1.5.8`, `1.5.0-rc.2`, `1.5.9-build.4949`, `1.5.9-local+sha.859348c`
    expect(version.full.startsWith([version.major, version.minor, version.dot].join('.'))).toBe(true);
  });
});
