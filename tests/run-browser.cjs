// Run the existing browser suite; Playwright is a development-only dependency.
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage();
    const response = await page.goto(process.env.TEST_URL || 'http://127.0.0.1:8765/tests/');
    if (!response?.ok()) throw new Error(`Self-test page returned HTTP ${response?.status()}`);
    await page.waitForFunction(() => window.__RESULTS__?.done, null, { timeout: 90000 });
    const results = await page.evaluate(() => window.__RESULTS__);
    console.log(JSON.stringify(results, null, 2));
    if (results.fatal || results.failed || !results.total || results.passed !== results.total) {
      throw new Error('Browser self-test failed or returned incomplete results');
    }
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
