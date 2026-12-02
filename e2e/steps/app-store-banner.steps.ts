import { createBdd } from 'playwright-bdd';
import { expect } from '@playwright/test';
import { DATA_WAIT } from './timeouts';

const { When, Then } = createBdd();

const APP_STORE_URL = 'https://apps.apple.com/us/app/cadence-music-player/id6789271372';

Then('I see the App Store banner linking to the Cadence app', async ({ page }) => {
  await expect(page.getByTestId('app-store-banner')).toBeVisible({ timeout: DATA_WAIT });
  await expect(page.getByTestId('app-store-banner-link')).toHaveAttribute('href', APP_STORE_URL);
});

Then('the App Store banner sits above the app, not over it', async ({ page }) => {
  // Geometry, not CSS: the Ionic shell's top edge must start at or below the
  // banner's bottom edge, so no header or title can be hidden behind it.
  const banner = await page.getByTestId('app-store-banner').boundingBox();
  const shell = await page.locator('ion-app').boundingBox();
  if (!banner || !shell) throw new Error('banner or ion-app has no box');
  expect(banner.y).toBe(0);
  expect(banner.height).toBeGreaterThan(0);
  expect(shell.y).toBeGreaterThanOrEqual(banner.y + banner.height);
});

When('I dismiss the App Store banner', async ({ page }) => {
  await page.getByTestId('app-store-banner-dismiss').click();
});

Then('the App Store banner is gone', async ({ page }) => {
  await expect(page.getByTestId('app-store-banner')).toHaveCount(0, { timeout: DATA_WAIT });
  // The durable signal: the dismissal is persisted, so a reload stays quiet.
  expect(await page.evaluate(() => localStorage.getItem('cadence.appStoreBanner.dismissed'))).toBe(
    'true',
  );
});
