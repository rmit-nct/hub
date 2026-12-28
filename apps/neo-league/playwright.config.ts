import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end flows against the production build and the local Supabase
 * (`bun sb:start`, freshly reset). `bun e2e` builds and starts the app on
 * :7805 with the local keys; CI runs the same after the gates.
 */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  timeout: 60_000,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: 'http://127.0.0.1:7805',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'bun run build && bun run start -p 7805 -H 127.0.0.1',
    url: 'http://127.0.0.1:7805/sign-in',
    timeout: 300_000,
    reuseExistingServer: !process.env.CI,
  },
});
