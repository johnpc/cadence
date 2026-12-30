import { createBdd } from 'playwright-bdd';
import { expect, type Locator, type Page } from '@playwright/test';
import { DATA_WAIT } from './timeouts';
import { login, logout, createPlaylist, deletePlaylistsByName, type Session } from './jellyfinApi';

const { Given, When, Then, Before, After } = createBdd();

const USER = process.env.TEST_USERNAME as string;
const PASS = process.env.TEST_PASSWORD as string;

/** The playlists these scenarios create (one via the UI, one via the API) —
 * fixed names, swept before and after so a crashed run can't leave an EMPTY
 * owned playlist behind for the other playlist scenarios to trip over. */
const NAMES = ['E2E Build Mix', 'E2E Build Target'];
let owner: Session | null = null;

async function sweep(): Promise<void> {
  const s = owner ?? (await login(USER, PASS));
  owner = s;
  for (const name of NAMES) await deletePlaylistsByName(s, name);
}

// Scoped to @playlist-build: step files load in EVERY area, so an unscoped hook
// would sign in and sweep after every scenario everywhere.
Before({ tags: '@playlist-build' }, async () => {
  owner = null;
  await sweep().catch(() => undefined);
});

After({ tags: '@playlist-build' }, async () => {
  try {
    await sweep();
    if (owner) await logout(owner.token);
  } catch {
    /* best-effort teardown */
  }
});

Given('I own an empty playlist called {string}', async ({ page: _page }, name: string) => {
  owner = owner ?? (await login(USER, PASS));
  await createPlaylist(owner, name, false, []);
});

When('I create a playlist called {string}', async ({ page }, name: string) => {
  // The "+" sits beside the Playlists filter in Your Library (sidebar on desktop).
  const btn = page.getByTestId('create-playlist').first();
  await expect(btn).toBeVisible({ timeout: DATA_WAIT });
  await btn.click();
  // Several "New playlist" alerts exist (one per mounted library list / track
  // menu); only the open one is interactive.
  const alert = page.locator('ion-alert:has-text("New playlist"):not(.overlay-hidden)');
  await expect(alert).toBeVisible({ timeout: DATA_WAIT });
  await alert.locator('input').fill(name);
  await alert.getByRole('button', { name: 'Create' }).click();
});

Then('I am inside the {string} playlist', async ({ page }, name: string) => {
  await expect(page).toHaveURL(/\/playlist\//, { timeout: DATA_WAIT });
  await expect(page.getByTestId('playlist-detail').getByTestId('playlist-title')).toHaveText(name, {
    timeout: DATA_WAIT,
  });
});

Then('the playlist invites me to find songs', async ({ page, $testInfo }) => {
  const finder = page.getByTestId('playlist-finder');
  await expect(finder).toBeVisible({ timeout: DATA_WAIT });
  await expect(finder).toContainText("Let's find something for your playlist");
  await expect(finder.getByTestId('playlist-finder-search')).toBeVisible();
  await page.screenshot({ path: $testInfo.outputPath('empty-playlist-finder.png') });
});

When('I search the playlist finder for {string}', async ({ page }, term: string) => {
  await page.getByTestId('playlist-finder-search').locator('input').fill(term);
  await expect(page.getByTestId('playlist-finder-result').first()).toBeVisible({
    timeout: DATA_WAIT,
  });
});

// The song added from the finder, by id — names can recur in the library.
let addedTrackId = '';

When('I add the first found song', async ({ page }) => {
  const row = page.getByTestId('playlist-finder-result').first();
  addedTrackId = (await row.getAttribute('data-track-id')) ?? '';
  expect(addedTrackId).not.toBe('');
  await row.getByTestId('playlist-finder-result-add').click();
});

Then('the found song shows as added', async ({ page, $testInfo }) => {
  // Optimistically "added", then "in-playlist" once the refetched track list
  // confirms it — either is the song being in the playlist.
  const row = page.locator(
    `[data-testid="playlist-finder-result"][data-track-id="${addedTrackId}"]`,
  );
  await expect(row).toHaveAttribute('data-state', /added|in-playlist/, { timeout: DATA_WAIT });
  await expect(row.getByTestId('playlist-finder-result-add')).toBeDisabled();
  await page.screenshot({ path: $testInfo.outputPath('song-added-in-place.png') });
});

Then('the playlist lists {int} track', async ({ page }, n: number) => {
  await expect(page.getByTestId('playlist-detail').getByTestId('track-row')).toHaveCount(n, {
    timeout: DATA_WAIT,
  });
});

/** Open the first song result's "…" menu and its Add-to-playlist picker. */
async function openPickerFromSearch(page: Page): Promise<Locator> {
  const results = page.getByTestId('search-results');
  await expect(results.getByTestId('track-row').first()).toBeVisible({ timeout: DATA_WAIT });
  await results.getByTestId('add-to-playlist').first().click();
  // Every track row owns a (hidden) sheet; the role query sees only the open one.
  const menu = page.getByRole('dialog', { name: 'Track options' });
  await expect(menu).toBeVisible({ timeout: DATA_WAIT });
  await menu.getByRole('button', { name: 'Add to playlist…' }).click();
  const picker = page.getByTestId('playlist-picker');
  await expect(picker).toBeVisible({ timeout: DATA_WAIT });
  return picker;
}

When(
  'I add the first song result to the {string} playlist',
  async ({ page }, playlistName: string) => {
    const picker = await openPickerFromSearch(page);
    await picker.getByRole('button', { name: playlistName, exact: true }).click();
  },
);

When(
  'I filter the playlist picker for {string} and pick the only match',
  async ({ page, $testInfo }, term: string) => {
    const picker = await openPickerFromSearch(page);
    const before = await picker.getByTestId('playlist-picker-row').count();
    expect(before).toBeGreaterThan(1); // the fixture user owns at least two playlists
    await picker.getByTestId('playlist-picker-search').locator('input').fill(term);
    await expect(picker.getByTestId('playlist-picker-row')).toHaveCount(1, { timeout: DATA_WAIT });
    await page.screenshot({ path: $testInfo.outputPath('picker-filtered.png') });
    await picker.getByTestId('playlist-picker-row').first().click();
  },
);

Then('the confirmation offers to view the playlist', async ({ page, $testInfo }) => {
  const toast = page.getByTestId('app-toast');
  await expect(toast).toContainText('Added to', { timeout: DATA_WAIT });
  await expect(toast.getByRole('button', { name: 'View' })).toBeVisible();
  await page.screenshot({ path: $testInfo.outputPath('added-toast-view.png') });
});

When('I tap View on the confirmation', async ({ page }) => {
  await page.getByTestId('app-toast').getByRole('button', { name: 'View' }).click();
});
