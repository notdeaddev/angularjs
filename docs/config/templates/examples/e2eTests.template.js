const { test, expect } = require('@playwright/test');

test.beforeEach(async ({ page }) => {
  await page.goto('/{$ doc.example.deployments[doc.deployment.name].outputPath $}');
});

{$ doc.innerTest $}
