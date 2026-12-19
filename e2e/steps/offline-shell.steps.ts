import { createBdd } from 'playwright-bdd';
import { expect } from '@playwright/test';
import { DATA_WAIT } from './timeouts';
import { navigate } from './app-shell.steps';

const { When, Then } = createBdd();

// The offline shell: with Offline mode on, the same four tabs become the
// on-device player. Everything asserted here renders from the download index
// (real audio downloaded earlier in the scenario) — never from the server.

When('I open the offline home', async ({ page }) => {
  await navigate(page, 'Home');
});

Then(
  'Home is the offline home, counting {int} downloaded song',
  async ({ page }, count: number) => {
    await expect(page.getByTestId('offline-home')).toBeVisible({ timeout: DATA_WAIT });
    await expect(page.getByTestId('offline-summary')).toContainText(
      `${count} song${count === 1 ? '' : 's'}`,
    );
  },
);

Then(
  'the offline home has an {string} shelf with my downloaded album',
  async ({ page }, title: string) => {
    const shelf = page.getByTestId('offline-albums-shelf');
    await expect(shelf.getByRole('heading', { name: title })).toBeVisible();
    // One song was downloaded → exactly one album tile, labelled "1 song".
    await expect(shelf.getByTestId('offline-tile')).toHaveCount(1);
    await expect(shelf.getByTestId('offline-tile')).toContainText('1 song');
  },
);

Then('the library tab is labelled {string}', async ({ page }, label: string) => {
  // The desktop sidebar link (CI width) keeps its testid across modes; only the
  // label and destination semantics change.
  await expect(page.getByTestId('nav-library')).toHaveText(label, { timeout: DATA_WAIT });
});

Then('search offers only my downloads', async ({ page }) => {
  await expect(page.getByTestId('search-offline-idle')).toBeVisible({ timeout: DATA_WAIT });
  await expect(page.getByTestId('genre-tiles')).toHaveCount(0);
});

When('I open the Books tab in offline mode', async ({ page }) => {
  await navigate(page, 'Audiobooks');
});

Then('Books says I have no downloaded books', async ({ page }) => {
  // Nothing book-shaped was downloaded, so the offline Books tab must say so —
  // and NOT fall back to the server's audiobook library.
  await expect(page.getByText('No downloaded books')).toBeVisible({ timeout: DATA_WAIT });
  await expect(page.getByTestId('audiobooks')).toHaveCount(0);
});

When('I open the first album on the offline home', async ({ page }) => {
  await navigate(page, 'Home');
  const tile = page.getByTestId('offline-albums-shelf').getByTestId('offline-tile').first();
  await tile.getByRole('button', { name: /^Open / }).click();
  await expect(page).toHaveURL(/\/offline\/album\//, { timeout: DATA_WAIT });
});

Then("I see the album's downloaded songs", async ({ page }) => {
  const group = page.getByTestId('offline-group');
  await expect(group).toBeVisible({ timeout: DATA_WAIT });
  await expect(group.getByTestId('track-row')).toHaveCount(1);
});

When("I open that album's regular page by URL", async ({ page }) => {
  const id = new URL(page.url()).pathname.split('/').pop();
  expect(id).toBeTruthy();
  await page.goto(`/album/${id}`);
});

Then('I land on its downloaded songs instead', async ({ page }) => {
  await expect(page).toHaveURL(/\/offline\/album\//, { timeout: DATA_WAIT });
  await expect(page.getByTestId('offline-group').getByTestId('track-row')).toHaveCount(1, {
    timeout: DATA_WAIT,
  });
});

When('I turn Offline mode off from the offline home', async ({ page }) => {
  await navigate(page, 'Home');
  await page.getByTestId('offline-go-online').click();
  await expect(async () => {
    expect(await page.evaluate(() => localStorage.getItem('cadence.forceOffline'))).toBe('off');
  }).toPass({ timeout: DATA_WAIT });
});

Then('Home shows the streaming shelves again', async ({ page }) => {
  await expect(page.getByTestId('home-shelves')).toBeVisible({ timeout: DATA_WAIT });
  await expect(page.getByTestId('offline-home')).toHaveCount(0);
});
