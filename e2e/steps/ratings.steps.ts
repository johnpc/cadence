import { createBdd } from 'playwright-bdd';
import { expect, type Page } from '@playwright/test';
import { DATA_WAIT } from './timeouts';

const { Given, When, Then } = createBdd();

/**
 * The hermetic CI Jellyfin has no CadenceConfig plugin, so the ratings backend
 * is faked at the network edge (like the Storyteller bridge in readalong.steps):
 * /Cadence/Config advertises BookRatings, and an in-memory map behind
 * /Cadence/Books/* answers GET/PUT/DELETE the way the plugin does — so every
 * assertion below is on what the app RENDERED after a real round trip through
 * its own fetchers, cache and optimistic update.
 */
let fakeRatings = new Map<string, number>();

const rows = (page: Page) => page.getByTestId('audiobooks').getByTestId('book-row');
const rowOf = (page: Page, title: string) => rows(page).filter({ hasText: title }).first();
// The CURRENT book page only — the last one in the DOM: Ionic keeps earlier
// book pages mounted in the tab's outlet (see readalong-library.steps).
const ratingBlock = (page: Page) => page.getByTestId('book-rating').last();
const stars = (page: Page) => ratingBlock(page).getByTestId('star-rating');
const hint = (page: Page) => page.getByTestId('book-rating-hint').last();
const title = (page: Page) => page.getByTestId('book-title').last();

Given('the server stores book ratings', async ({ page }) => {
  fakeRatings = new Map();
  await page.route('**/Cadence/Config', (route) =>
    route.fulfill({ json: { BookRatings: true, LidarrProxy: false, DeezerImport: false } }),
  );
  await page.route(
    (url) => url.pathname.endsWith('/Cadence/Books/Ratings'),
    (route) =>
      route.fulfill({
        json: {
          Ratings: [...fakeRatings].map(([ItemId, Rating]) => ({
            ItemId,
            Rating,
            RatedAt: '2026-12-28T12:00:00Z',
          })),
        },
      }),
  );
  await page.route(/\/Cadence\/Books\/[^/]+\/Rating$/, async (route) => {
    const req = route.request();
    const id = decodeURIComponent(
      new URL(req.url()).pathname.split('/Cadence/Books/')[1].split('/')[0],
    );
    if (req.method() === 'PUT') {
      const body = req.postDataJSON() as { Rating?: number };
      const rating = body.Rating ?? 0;
      if (!Number.isInteger(rating) || rating < 1 || rating > 5)
        return route.fulfill({ status: 400, body: 'Rating must be 1–5' });
      fakeRatings.set(id, rating);
      return route.fulfill({
        json: { ItemId: id, Rating: rating, RatedAt: '2026-12-28T12:00:00Z' },
      });
    }
    if (req.method() === 'DELETE') {
      fakeRatings.delete(id);
      return route.fulfill({ status: 204 });
    }
    return route.fulfill({ status: 405 });
  });
});

Then("the book's page offers a rating with no stars lit", async ({ page }) => {
  const group = stars(page);
  await expect(group).toHaveAttribute('data-value', '0', { timeout: DATA_WAIT });
  await expect(group.getByRole('radio', { checked: true })).toHaveCount(0);
  await expect(hint(page)).toHaveText('Only you see this');
});

When('I rate the book {int} stars', async ({ page }, n: number) => {
  await stars(page).getByTestId(`star-${n}`).click();
});

When('I pick the lit {int}-star rating again', async ({ page }, n: number) => {
  const star = stars(page).getByTestId(`star-${n}`);
  await expect(star).toHaveAttribute('aria-checked', 'true', { timeout: DATA_WAIT });
  await star.click();
});

Then("the book's rating reads {int} stars", async ({ page, $testInfo }, n: number) => {
  const group = stars(page);
  await expect(group).toHaveAttribute('data-value', String(n), { timeout: DATA_WAIT });
  await expect(group.getByRole('radio', { name: `${n} stars`, exact: true })).toHaveAttribute(
    'aria-checked',
    'true',
  );
  await expect(hint(page)).toHaveText(`${n} of 5 · pick the same star again to clear`);
  await page.screenshot({ path: $testInfo.outputPath(`book-rating-${n}-stars.png`) });
});

Then(
  'the app saved a {int}-star rating for {string} on the server',
  async ({ page }, n: number, bookTitle: string) => {
    await expect(title(page)).toHaveText(bookTitle, { timeout: DATA_WAIT });
    const id = decodeURIComponent(new URL(page.url()).pathname.split('/audiobook/')[1] ?? '');
    await expect(() => expect(fakeRatings.get(id)).toBe(n)).toPass({ timeout: DATA_WAIT });
  },
);

Then('the server holds no rating for {string}', async ({ page }, bookTitle: string) => {
  await expect(title(page)).toHaveText(bookTitle, { timeout: DATA_WAIT });
  const id = decodeURIComponent(new URL(page.url()).pathname.split('/audiobook/')[1] ?? '');
  await expect(() => expect(fakeRatings.has(id)).toBe(false)).toPass({ timeout: DATA_WAIT });
});

Then('the rating reads the same in the light theme', async ({ page, $testInfo }) => {
  // The stars are styled only through design tokens, so they must read in BOTH
  // palettes. Switch the persisted preference, reload, check, switch back.
  const value = await stars(page).getAttribute('data-value');
  await page.evaluate(() => localStorage.setItem('cadence.theme-preference', 'light'));
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light', { timeout: DATA_WAIT });
  await expect(stars(page)).toHaveAttribute('data-value', value ?? '', { timeout: DATA_WAIT });
  // Park the pointer so no star sits in its hover shade in the shot.
  await page.mouse.move(0, 0);
  await page.screenshot({ path: $testInfo.outputPath('book-rating-light.png') });
  await page.evaluate(() => localStorage.setItem('cadence.theme-preference', 'dark'));
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark', { timeout: DATA_WAIT });
});

Then(
  'the row for {string} shows a {int}-star rating',
  async ({ page, $testInfo }, title: string, n: number) => {
    const glyph = rowOf(page, title).getByTestId('book-rating-glyph');
    await expect(glyph).toHaveText(String(n), { timeout: DATA_WAIT });
    await expect(glyph).toHaveAccessibleName(`Your rating: ${n} of 5`);
    await page.screenshot({ path: $testInfo.outputPath(`books-row-${n}-stars.png`) });
  },
);

Then('the row for {string} shows no rating', async ({ page }, title: string) => {
  await expect(rowOf(page, title)).toBeAttached({ timeout: DATA_WAIT });
  await expect(rowOf(page, title).getByTestId('book-rating-glyph')).toHaveCount(0, {
    timeout: DATA_WAIT,
  });
});

Then(
  'the row for {string} shows its {int}-star rating on a phone-sized screen',
  async ({ page, $testInfo }, title: string, n: number) => {
    // A real phone layout, not a resized desktop one: set the viewport, reload so
    // the shell mounts for that width (no stale desktop page underneath), and
    // open the Books tab through the tab bar.
    const desktop = page.viewportSize() ?? { width: 1280, height: 720 };
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/audiobooks');
    await expect(page.getByTestId('audiobooks').first()).toBeVisible({ timeout: DATA_WAIT });
    const glyph = rowOf(page, title).getByTestId('book-rating-glyph');
    await expect(glyph).toHaveText(String(n), { timeout: DATA_WAIT });
    // Fully inside the 390 px viewport: the meta line ellipsizes the author, it
    // never pushes the stars off the edge.
    const box = await glyph.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.x + box!.width).toBeLessThanOrEqual(390);
    await page.screenshot({ path: $testInfo.outputPath('books-row-rated-phone.png') });
    await page.setViewportSize(desktop);
    await page.goto('/audiobooks');
    await expect(page.getByTestId('audiobooks').first()).toBeVisible({ timeout: DATA_WAIT });
  },
);

When('I sort the books by {string}', async ({ page }, label: string) => {
  // IonSelect popover: see library-view.steps for why we wait for any previous
  // popover to be gone and pick the radio by its exact label.
  const popover = page.locator('ion-popover');
  await expect(popover).toHaveCount(0, { timeout: DATA_WAIT });
  await page.getByTestId('audiobook-sort').click();
  await popover.getByRole('radio', { name: label, exact: true }).click();
  await expect(popover).toHaveCount(0, { timeout: DATA_WAIT });
});

Then(
  'the books are listed as {string}, {string}, then the rest',
  async ({ page }, first: string, second: string) => {
    // The list is the last top-level section (Continue listening may precede
    // it); A–Z nests letter sections inside it, so take DIRECT child sections
    // only. Both named books must lead, in this order — a stable sort that
    // merely kept the alphabetical order would fail this.
    const list = page
      .getByTestId('audiobooks')
      .locator(':scope > section')
      .last()
      .getByTestId('book-row');
    await expect(list.nth(0).locator('.track-row__title')).toHaveText(first, {
      timeout: DATA_WAIT,
    });
    await expect(list.nth(1).locator('.track-row__title')).toHaveText(second, {
      timeout: DATA_WAIT,
    });
    expect(await list.count()).toBeGreaterThan(2);
  },
);

Then("the book's page invites me to rate it", async ({ page, $testInfo }) => {
  const block = ratingBlock(page);
  await expect(block).toHaveClass(/book-rating--prompt/, { timeout: DATA_WAIT });
  await expect(block).toContainText('Finished — rate it?');
  await page.screenshot({ path: $testInfo.outputPath('book-rating-prompt.png') });
});

Then("the book's page does not invite a rating", async ({ page }) => {
  const block = ratingBlock(page);
  await expect(block).toBeVisible({ timeout: DATA_WAIT });
  await expect(block).not.toHaveClass(/book-rating--prompt/);
  await expect(block).toContainText('Your rating');
});

Then("the book's page has no rating control", async ({ page }) => {
  await expect(page.getByTestId('book-header')).toBeVisible({ timeout: DATA_WAIT });
  await expect(page.getByTestId('book-rating')).toHaveCount(0);
});
