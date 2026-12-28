import { existsSync, readFileSync } from 'node:fs';
import { defineConfig, devices } from '@playwright/test';
import { defineBddConfig } from 'playwright-bdd';

/**
 * Load .env.local (gitignored) for local runs so TEST_USERNAME / TEST_PASSWORD
 * (the Jellyfin cadence-test user) are available without a dependency. In CI
 * these come from GitHub secrets.
 */
if (existsSync('.env.local')) {
  for (const line of readFileSync('.env.local', 'utf8').split('\n')) {
    const match = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (match && !process.env[match[1]]) process.env[match[1]] = match[2];
  }
}

/**
 * Acceptance tests are Gherkin .feature files in e2e/features/ with step
 * definitions in e2e/steps/. playwright-bdd compiles them into Playwright
 * specs under .features-gen/ at run time.
 */
const E2E_PORT = Number(process.env.E2E_PORT) || 5173;

const testDir = defineBddConfig({
  features: 'e2e/features/**/*.feature',
  steps: 'e2e/steps/**/*.ts',
  // Scenarios tagged @requires-deploy assert LIVE backend behavior (real
  // Jellyfin reads/writes) that only holds against the real server; excluded
  // from default runs. Include them with RUN_PENDING_DEPLOY=1.
  tags: process.env.RUN_PENDING_DEPLOY ? undefined : 'not @requires-deploy',
});

export default defineConfig({
  testDir,
  fullyParallel: true,
  // Scenarios within an area run serially in CI (one Jellyfin user + DeviceId
  // per area; scenarios in an area share and mutate that user's state). Locally,
  // 4 workers for speed.
  workers: process.env.CI ? 1 : 4,
  forbidOnly: !!process.env.CI,
  // NEVER retry. A scenario that fails is a bug in the test, the app, or the
  // environment, and it gets fixed. Retrying until green hides exactly the
  // failures these tests exist to catch (see CLAUDE.md → "No ignored failures").
  retries: 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  // CI runners are slower than a dev machine and the hermetic Jellyfin is cold
  // on first use — give tests and assertions extra headroom there.
  timeout: process.env.CI ? 120_000 : 60_000,
  expect: { timeout: process.env.CI ? 30_000 : 15_000 },
  use: {
    baseURL: `http://localhost:${E2E_PORT}`,
    trace: 'on-first-retry',
    // Record at the viewport's own size: the default 800×800 canvas letterboxes a
    // 1280×720 page with a dead band along the bottom.
    video: process.env.VIDEO ? { mode: 'on', size: { width: 1280, height: 720 } } : 'off',
    actionTimeout: 15_000,
    navigationTimeout: 30_000,
    // SLOWMO=<ms> launches a visible browser that pauses between actions so a
    // human can watch the Gherkin run, e.g. `SLOWMO=600 npm run test:e2e`.
    launchOptions: { slowMo: Number(process.env.SLOWMO) || 0 },
  },
  projects: [
    {
      name: 'chromium',
      // CI runs real Google Chrome, not Playwright's open-source Chromium build:
      // Chromium has no AAC decoder, so m4b audiobooks (and any AAC track) never
      // play there and "resume where you left off" can't be exercised honestly.
      // Locally the default Chromium is fine; set PW_CHANNEL=chrome to match CI.
      grepInvert: /@phone/,
      use: {
        ...devices['Desktop Chrome'],
        channel: process.env.PW_CHANNEL || (process.env.CI ? 'chrome' : undefined),
      },
    },
    {
      // Scenarios tagged @phone run ONLY here: the same Chrome at a phone's
      // viewport, so the shell mounts as a phone (tab bar, mini-player, sheets)
      // from the first paint — and a VIDEO=1 recording is phone-shaped, not a
      // strip letterboxed into a desktop frame. Same server, same user.
      name: 'phone',
      grep: /@phone/,
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 390, height: 844 },
        channel: process.env.PW_CHANNEL || (process.env.CI ? 'chrome' : undefined),
      },
    },
  ],
  webServer: {
    command: `npm run dev -- --port ${E2E_PORT} --strictPort`,
    url: `http://localhost:${E2E_PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
