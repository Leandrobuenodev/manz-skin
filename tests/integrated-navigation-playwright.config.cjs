const { defineConfig } = require('@playwright/test');
const path = require('node:path');

module.exports = defineConfig({
  testDir: './e2e',
  testMatch: 'integrated-site.spec.cjs',
  timeout: 60000,
  expect: { timeout: 10000 },
  workers: 1,
  retries: 0,
  outputDir: path.resolve('test-results-integrated-navigation-20261103'),
  reporter: [
    ['list'],
    ['json', { outputFile: path.resolve('audit-results/e2e-integrated-navigation-20261103.json') }]
  ],
  use: {
    baseURL: 'http://127.0.0.1:8001',
    channel: 'chrome',
    screenshot: 'off',
    trace: 'retain-on-failure'
  },
  webServer: {
    command: 'python scripts/serve-preview.py',
    cwd: path.resolve(__dirname, '..'),
    url: 'http://127.0.0.1:8001/',
    reuseExistingServer: true,
    timeout: 20000
  },
  projects: [
    { name: '390x844', use: { viewport: { width: 390, height: 844 } } },
    { name: '1440x900', use: { viewport: { width: 1440, height: 900 } } }
  ]
});
