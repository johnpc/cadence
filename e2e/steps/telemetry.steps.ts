import { createBdd } from 'playwright-bdd';
import { expect, type Page } from '@playwright/test';
import { DATA_WAIT } from './timeouts';

const { Given, When, Then } = createBdd();

/** The server's allowlist (jellyfin-plugin-cadence-config `POST /Cadence/Rum`). */
const ALLOWLIST = [
  'app_launched',
  'play_started',
  'play_error',
  'search',
  'download_started',
  'download_completed',
  'request_music',
  'request_book',
  'offline_entered',
  'cast_started',
  'read_along_opened',
];

interface RumBatch {
  events: { name: string; count: number }[];
}

/** Every batch the app posted this scenario (the fake plugin records them). */
let batches: RumBatch[] = [];

/** Fake the CadenceConfig plugin at the network edge (the hermetic Jellyfin has
 * no plugin): `/Cadence/Config` answers with the telemetry switch, and
 * `/Cadence/Rum` records what the app sends. */
async function installPluginFake(page: Page, telemetry: boolean) {
  batches = [];
  await page.route(
    (url) => url.pathname.endsWith('/Cadence/Config'),
    (route) => route.fulfill({ json: { Telemetry: telemetry, LidarrProxy: false } }),
  );
  await page.route(
    (url) => url.pathname.endsWith('/Cadence/Rum'),
    (route) => {
      if (route.request().method() !== 'POST') return route.fulfill({ status: 404 });
      batches.push(route.request().postDataJSON() as RumBatch);
      return route.fulfill({ status: 204 });
    },
  );
}

Given('the server has turned telemetry on', ({ page }) => installPluginFake(page, true));

Given('the server has telemetry off', ({ page }) => installPluginFake(page, false));

When('the page is hidden', async ({ page }) => {
  // What a tab switch or a home-button press does: the document reports
  // `hidden` and fires `visibilitychange` — the moment the app flushes.
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
});

const count = (batch: RumBatch, name: string) =>
  batch.events.find((e) => e.name === name)?.count ?? 0;

Then(
  'one usage batch was posted counting {string} once, {string} at least once and {string} once',
  // playwright-bdd reads the fixture names off a destructured first argument,
  // so a step with nothing to take still destructures (unused, hence `_page`).
  async ({ page: _page }, once: string, atLeast: string, alsoOnce: string) => {
    await expect.poll(() => batches.length, { timeout: DATA_WAIT }).toBe(1);
    const batch = batches[0];
    expect(count(batch, once)).toBe(1);
    expect(count(batch, atLeast)).toBeGreaterThanOrEqual(1);
    expect(count(batch, alsoOnce)).toBe(1);
  },
);

Then('the batch carries only allowlisted event names and counts', ({ page: _page }) => {
  const batch = batches[0];
  expect(batch.events.length).toBeGreaterThan(0);
  expect(batch.events.length).toBeLessThanOrEqual(50);
  for (const event of batch.events) {
    expect(Object.keys(event).sort()).toEqual(['count', 'name']);
    expect(ALLOWLIST).toContain(event.name);
    expect(Number.isInteger(event.count) && event.count > 0).toBe(true);
  }
});

Then('no usage batch was posted', async ({ page }) => {
  // Give a would-be flush every chance to fire (the hidden flush is immediate;
  // a scheduled one is a minute away and must not exist at all).
  await page.waitForTimeout(1_500);
  expect(batches).toEqual([]);
});
