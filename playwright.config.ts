import { defineConfig, devices } from '@playwright/test';

// E2E runs against the real built static site (`npm run build` first, so the
// Pagefind index exists), served by `astro preview`.
export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  reporter: [['list']],
  use: { baseURL: 'http://localhost:4321', trace: 'off' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    // Full build (incl. the Pagefind index) so the search e2e tests have an index
    // to query — `build:site` alone omits Pagefind.
    command: 'npm run build && npm run preview',
    url: 'http://localhost:4321',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
