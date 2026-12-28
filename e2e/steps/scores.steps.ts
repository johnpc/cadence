import { createBdd } from 'playwright-bdd';
import { expect, type Page } from '@playwright/test';
import { DATA_WAIT } from './timeouts';
import { bookGroupId, login } from './jellyfinApi';

const { Given, When, Then } = createBdd();
const USERNAME = process.env.TEST_USERNAME;
const PASSWORD = process.env.TEST_PASSWORD;

/**
 * The CadenceConfig plugin's scores endpoint, faked at the network edge: the
 * hermetic CI Jellyfin has no plugin. The entries are keyed by the fixture
 * books' REAL item ids (read from the e2e server), exactly as the plugin keys
 * them, so the rows and the ordering the scenarios assert are the app's own.
 */
const SCORED = [
  {
    title: 'Kestrel Hour',
    Rating: 4.31,
    Count: 12345,
    Source: 'hardcover',
    Url: 'https://hardcover.app/books/kestrel-hour',
  },
  {
    title: 'Harbor Winds',
    Rating: 3.9,
    Count: 87,
    Source: 'openlibrary',
    Url: 'https://openlibrary.org/works/OL1W',
  },
];

async function fixtureScores() {
  const s = await login(USERNAME as string, PASSWORD as string);
  const Scores = [];
  for (const { title, ...score } of SCORED) {
    Scores.push({ ItemId: await bookGroupId(s, title), ...score });
  }
  return { UpdatedAt: '2026-12-28T06:00:00Z', Scores };
}

/** Rows of the MAIN list only — a book the suite has played also sits in the
 * "Continue listening" section above it, which would double every match. */
const rows = (page: Page) =>
  page.locator(
    '[data-testid="audiobooks"] section:not([data-testid="audiobooks-highlights"]) [data-testid="book-row"]',
  );
const rowOf = (page: Page, title: string) =>
  rows(page).filter({ has: page.locator('.track-row__title', { hasText: title }) });

Given('the server serves community scores for the fixture books', async ({ page }) => {
  let scores: Awaited<ReturnType<typeof fixtureScores>> | null = null;
  await page.route('**/Cadence/Config', (route) =>
    route.fulfill({ json: { BookScores: true, LidarrProxy: false, DeezerImport: false } }),
  );
  await page.route('**/Cadence/Books/Scores', async (route) => {
    scores ??= await fixtureScores();
    return route.fulfill({ json: scores });
  });
});

Given('the server serves no community scores', async ({ page }) => {
  await page.route('**/Cadence/Config', (route) =>
    route.fulfill({ json: { BookScores: false, LidarrProxy: false, DeezerImport: false } }),
  );
  await page.route('**/Cadence/Books/Scores', (route) => route.fulfill({ status: 404 }));
});

When('the app is shown at phone width', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
});

Given('the app uses the light theme', async ({ page }) => {
  // The theme preference is read before first paint (initTheme) from this key.
  await page.addInitScript(() => localStorage.setItem('cadence.theme-preference', 'light'));
});

Then('the Books list reads in the light theme', async ({ page, $testInfo }) => {
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light', { timeout: DATA_WAIT });
  await expect(rows(page).first().getByTestId('book-score')).toBeVisible({ timeout: DATA_WAIT });
  await page.screenshot({ path: $testInfo.outputPath('books-scores-light.png') });
});

Then(
  'the row for {string} shows a community score of {string}',
  async ({ page, $testInfo }, title: string, score: string) => {
    const mark = rowOf(page, title).getByTestId('book-score');
    await expect(mark).toHaveText(`★${score}`, { timeout: DATA_WAIT });
    // The row may sit below the fold (K is far down a phone-height list).
    await mark.scrollIntoViewIfNeeded();
    // The source and reader count ride along as the accessible name.
    await expect(mark).toHaveAttribute(
      'aria-label',
      /^(Hardcover|Open Library) rating \d\.\d from [\d,]+ readers$/,
    );
    const width = page.viewportSize()?.width ?? 0;
    await page.screenshot({
      path: $testInfo.outputPath(`books-scores-${width < 600 ? 'phone' : 'desktop'}.png`),
    });
  },
);

Then('the row for {string} shows no community score', async ({ page }, title: string) => {
  await expect(rowOf(page, title)).toHaveCount(1, { timeout: DATA_WAIT });
  await expect(rowOf(page, title).getByTestId('book-score')).toHaveCount(0);
});

Then('the row for {string} keeps its title and author in view', async ({ page }, title: string) => {
  // At 390 px the meta line ellipsizes before anything is pushed off the row:
  // the title, the author and the score mark are all inside the viewport.
  const row = rowOf(page, title);
  await row.scrollIntoViewIfNeeded();
  for (const el of [row.locator('.track-row__title'), row.getByTestId('book-score')]) {
    await expect(el).toBeInViewport({ timeout: DATA_WAIT });
  }
  const box = (await row.boundingBox())!;
  expect(box.x + box.width).toBeLessThanOrEqual(390);
});

Then(
  "the book's page says {string} linking to {string}",
  async ({ page, $testInfo }, text: string, href: string) => {
    const line = page.getByTestId('book-header').getByTestId('book-score-line');
    await expect(line).toContainText(text, { timeout: DATA_WAIT });
    await expect(line.getByTestId('book-score-source')).toHaveAttribute('href', href);
    await page.screenshot({
      path: $testInfo.outputPath(
        `book-page-score-${href.includes('hardcover') ? 'hardcover' : 'openlibrary'}.png`,
      ),
    });
  },
);

When('I go back to the Audiobooks tab', async ({ page }) => {
  await page.locator('ion-back-button').first().click();
  await expect(page).toHaveURL(/\/audiobooks$/, { timeout: DATA_WAIT });
  await expect(rows(page).first()).toBeAttached({ timeout: DATA_WAIT });
});

When('I sort the audiobooks by {string}', async ({ page }, label: string) => {
  // Same IonSelect popover dance as the library sort (library-view.steps).
  const popover = page.locator('ion-popover');
  await expect(popover).toHaveCount(0, { timeout: DATA_WAIT });
  await page.getByTestId('audiobook-sort').click();
  await popover.getByRole('radio', { name: label, exact: true }).click();
  await expect(popover).toHaveCount(0, { timeout: DATA_WAIT });
});

const titles = async (page: Page) =>
  (await rows(page).locator('.track-row__title').allInnerTexts()).map((t) => t.trim());

Then(
  'the first book listed is {string}, then {string}',
  async ({ page }, first: string, second: string) => {
    await expect
      .poll(async () => (await titles(page)).slice(0, 2), { timeout: DATA_WAIT })
      .toEqual([first, second]);
  },
);

Then('no scored book is listed after an unscored one', async ({ page }) => {
  const scored: boolean[] = [];
  for (const row of await rows(page).all()) {
    scored.push((await row.getByTestId('book-score').count()) > 0);
  }
  expect(scored.length).toBeGreaterThan(2);
  const firstUnscored = scored.indexOf(false);
  expect(scored.slice(firstUnscored)).not.toContain(true);
});

Then('no row shows a community score', async ({ page }) => {
  await expect(rows(page).first()).toBeAttached({ timeout: DATA_WAIT });
  await expect(page.getByTestId('audiobooks').getByTestId('book-score')).toHaveCount(0);
});

Then('the sort menu offers no {string}', async ({ page }, label: string) => {
  const popover = page.locator('ion-popover');
  await page.getByTestId('audiobook-sort').click();
  await expect(popover.getByRole('radio', { name: 'A–Z', exact: true })).toBeVisible({
    timeout: DATA_WAIT,
  });
  await expect(popover.getByRole('radio', { name: label, exact: true })).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(popover).toHaveCount(0, { timeout: DATA_WAIT });
});
