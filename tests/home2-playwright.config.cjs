const { defineConfig } = require('@playwright/test');

module.exports = defineConfig({
  testDir: './e2e',
  testMatch: 'home2-mobile-layout.spec.cjs',
  timeout: 45000,
  workers: 1,
  retries: 0,
  outputDir: '../test-results-home2',
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:8001',
    channel: 'chrome',
    trace: 'off',
    screenshot: 'off',
  },
  webServer: {
    command: 'python scripts/serve-preview.py',
    url: 'http://127.0.0.1:8001/',
    reuseExistingServer: true,
    timeout: 20000,
  },
  projects: [
    { name: '375x812', use: { viewport: { width: 375, height: 812 } } },
    { name: '390x844', use: { viewport: { width: 390, height: 844 } } },
    { name: '430x932', use: { viewport: { width: 430, height: 932 } } },
    { name: '1440x900', use: { viewport: { width: 1440, height: 900 } } },
  ],
});
