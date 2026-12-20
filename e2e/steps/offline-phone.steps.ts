import { createBdd } from 'playwright-bdd';
import { expect, type Page } from '@playwright/test';
import { DATA_WAIT, DOWNLOAD_WAIT } from './timeouts';

const { Given, When, Then } = createBdd();

// The offline shell on a PHONE: navigation goes through Ionic's tab bar (not the
// desktop sidebar), which is where Ionic's per-tab page cache lives — the
// surface that broke when the shell swapped pages in place (a dead Back button
// in Settings, the Search tab showing Downloads). Every assertion is on the
// page that is actually visible; Ionic keeps hidden tab pages mounted.

const SHEET = 'ion-action-sheet[is-open]';

async function dismissSheet(page: Page) {
  const sheet = page.locator(SHEET);
  if (await sheet.count()) {
    await sheet
      .first()
      .evaluate((el) => (el as unknown as { dismiss: () => Promise<boolean> }).dismiss())
      .catch(() => undefined);
    await sheet.waitFor({ state: 'detached', timeout: 5_000 }).catch(() => undefined);
  }
}

/** Open the first visible book row's "…" sheet. */
async function openFirstBookMenu(page: Page) {
  await dismissSheet(page);
  await expect(page.getByTestId('audiobooks').first()).toBeVisible({ timeout: DATA_WAIT });
  const row = page.getByTestId('audiobooks').getByTestId('book-row').first();
  await expect(row).toBeVisible({ timeout: DATA_WAIT });
  await row.getByTestId('book-row-more').click();
  await expect(page.locator(SHEET)).toBeVisible({ timeout: DATA_WAIT });
}

/** Tap a bottom tab and wait for Ionic to settle on its route. */
async function tapTab(page: Page, tab: string) {
  const button = page.locator(`ion-tab-button[tab="${tab}"]`);
  await expect(button).toBeVisible({ timeout: DATA_WAIT });
  await button.click();
}

async function turnOfflineOnFromLibrary(page: Page) {
  await tapTab(page, 'library');
  // Streaming: the gear on Your Library. Offline: the gear on Downloads.
  const gear = page.getByTestId('library-settings').or(page.getByTestId('offline-settings'));
  await gear.first().click();
  const toggle = page.getByTestId('force-offline-toggle');
  await expect(toggle).toBeVisible({ timeout: DATA_WAIT });
  await toggle.click();
  await expect(async () => {
    expect(await page.evaluate(() => localStorage.getItem('cadence.forceOffline'))).toBe('on');
  }).toPass({ timeout: DATA_WAIT });
}

Given('I am using a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
});

When('I download the first book from its menu', async ({ page }) => {
  await openFirstBookMenu(page);
  await page.getByRole('button', { name: 'Download', exact: true }).click();
  await dismissSheet(page);
});

Then('the first book shows as downloaded', async ({ page }) => {
  // A book is several files; "Remove download" only appears once EVERY part's
  // bytes are stored — the durable signal, same as a song's.
  await expect(async () => {
    await openFirstBookMenu(page);
    await expect(page.getByRole('button', { name: 'Remove download' })).toBeVisible({
      timeout: 2_000,
    });
  }).toPass({ timeout: DOWNLOAD_WAIT });
  await dismissSheet(page);
});

When('I open Settings from the library tab and turn Offline mode on', async ({ page }) => {
  await turnOfflineOnFromLibrary(page);
});

When('I go back from Settings', async ({ page }) => {
  await page.locator('ion-back-button').first().click();
});

Then('the Downloads tab page is showing', async ({ page }) => {
  await expect(page).toHaveURL(/\/library$/, { timeout: DATA_WAIT });
  await expect(page.getByTestId('offline-library').first()).toBeVisible({ timeout: DATA_WAIT });
  await expect(page.getByTestId('page-title').filter({ hasText: 'Downloads' })).toBeVisible();
});

When('I tap the phone tab {string}', async ({ page }, tab: string) => {
  await tapTab(page, tab);
});

Then('the offline home is showing with the downloaded book', async ({ page }) => {
  await expect(page).toHaveURL(/\/home$/, { timeout: DATA_WAIT });
  await expect(page.getByTestId('offline-home')).toBeVisible({ timeout: DATA_WAIT });
  await expect(page.getByTestId('offline-summary')).toContainText('1 audiobook');
  await expect(page.getByTestId('offline-books-shelf').getByTestId('book-row')).toHaveCount(1);
});

Then('the offline search page is showing', async ({ page }) => {
  await expect(page).toHaveURL(/\/search$/, { timeout: DATA_WAIT });
  await expect(page.getByTestId('search-input')).toBeVisible({ timeout: DATA_WAIT });
  // The query typed earlier survives the shell swap (searchQueryStore), so this
  // is either the offline idle note (empty box) or the offline results note.
  await expect(
    page.getByTestId('search-offline-idle').or(page.getByTestId('search-offline-note')).first(),
  ).toBeVisible({ timeout: DATA_WAIT });
  // Ionic keeps the other tabs' pages mounted but hidden — none may be VISIBLE.
  await expect(page.locator('[data-testid="offline-library"]:visible')).toHaveCount(0);
});

Then('the offline Books page lists the downloaded book', async ({ page }) => {
  await expect(page).toHaveURL(/\/audiobooks$/, { timeout: DATA_WAIT });
  const books = page.getByTestId('offline-books');
  await expect(books).toBeVisible({ timeout: DATA_WAIT });
  await expect(books.getByTestId('book-row')).toHaveCount(1);
  await expect(books.getByTestId('book-row')).toContainText('3 parts');
});

Then('the streaming Home is showing', async ({ page }) => {
  await expect(page.getByTestId('home-shelves')).toBeVisible({ timeout: DATA_WAIT });
  await expect(page.locator('ion-tab-button[tab="library"]')).toContainText('Your Library');
});
