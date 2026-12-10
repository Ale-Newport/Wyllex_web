import { defineConfig, devices } from '@playwright/test';

/**
 * Two builds are tested. `dist` is the site as it ships before launch: no App Store link.
 * `dist-store` is built with test App Store values (below), to check the badge, the Smart App
 * Banner and the store copy. Those values are fakes for tests only; the real ones live in
 * Cloudflare Pages environment variables.
 */
const storeEnv = {
  PUBLIC_APP_STORE_ID: '1234567890',
  PUBLIC_APP_STORE_URL: 'https://apps.apple.com/gb/app/wyllex/id1234567890',
};
const wranglerEnv = { WRANGLER_SEND_METRICS: 'false', XDG_CONFIG_HOME: '/tmp/wyllex-config' };

export default defineConfig({
  testDir: './tests/browser',
  fullyParallel: true,
  workers: 3,
  timeout: 45000,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: 'https://localhost:8788',
    ignoreHTTPSErrors: true,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      testMatch: ['site.spec.ts', 'shots.spec.ts'],
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
    },
    {
      name: 'webkit',
      testMatch: 'site.spec.ts',
      use: { ...devices['Desktop Safari'], viewport: { width: 1280, height: 800 } },
    },
    {
      name: 'firefox',
      testMatch: 'site.spec.ts',
      use: { ...devices['Desktop Firefox'], viewport: { width: 1366, height: 768 } },
    },
    {
      name: 'mobile',
      testMatch: 'mobile.spec.ts',
      use: { ...devices['iPhone 13'] },
    },
    {
      name: 'store',
      testMatch: ['store.spec.ts', 'store-shots.spec.ts'],
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1440, height: 900 },
        baseURL: 'https://localhost:8789',
      },
    },
  ],
  webServer: [
    {
      command: 'npm run pages:dev',
      url: 'https://localhost:8788',
      ignoreHTTPSErrors: true,
      reuseExistingServer: !process.env.CI,
      timeout: 60000,
      env: wranglerEnv,
    },
    {
      command:
        'astro build --outDir dist-store && wrangler pages dev dist-store --port 8789 --local-protocol https --persist-to .wrangler/store-state',
      url: 'https://localhost:8789',
      ignoreHTTPSErrors: true,
      reuseExistingServer: !process.env.CI,
      timeout: 120000,
      env: { ...wranglerEnv, ...storeEnv },
    },
  ],
});
