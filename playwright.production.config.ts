import { defineConfig, devices } from '@playwright/test';

/**
 * Checks against the built production image (nginx), not the dev server.
 * Run through tools/production-image-check.sh, which starts the image and sets BASE_URL.
 */
if (!process.env['BASE_URL']) {
  throw new Error('BASE_URL is not set: run tools/production-image-check.sh <image>');
}

export default defineConfig({
  testDir: './e2e-production',
  forbidOnly: true,
  retries: 0,
  workers: 1,
  reporter: [['list']],
  outputDir: 'test-results/production',
  use: {
    ...devices['Desktop Chrome'],
    baseURL: process.env['BASE_URL'],
    // The CI test image (Dockerfile.test) has a system Chromium, not Playwright's download.
    launchOptions: { executablePath: process.env['CHROME_BIN'] || undefined },
  },
});
