import { createBdd } from 'playwright-bdd';
import { expect, type Page } from '@playwright/test';
import { DATA_WAIT } from './timeouts';
import { bookGroupId, login, resetAllBooks } from './jellyfinApi';

const { Given, When, Then } = createBdd();
const USERNAME = process.env.TEST_USERNAME;
const PASSWORD = process.env.TEST_PASSWORD;

/**
 * The hermetic CI Jellyfin has no CadenceConfig plugin, so the bookshelf store
 * is faked at the network edge (like ratings.steps): /Cadence/Config advertises
 * BookShelf, and an in-memory map behind /Cadence/Books/Shelf answers
 * GET/PUT/DELETE/POST the way the plugin does — every assertion is on what the
 * app RENDERED after a real round trip through its own fetchers and cache.
 */
let fakeShelf = new Map<string, string>();
/** Requests the fake plugin remembers: title → author (the books on their way). */
let fakePending = new Map<string, string | null>();
const ADDED_AT = '2026-12-29T12:00:00Z';

const shelfJson = () => ({
  Books: [...fakeShelf].map(([ItemId, AddedAt]) => ({ ItemId, AddedAt })),
  Pending: [...fakePending].map(([Title, Author]) => ({ Title, Author, RequestedAt: ADDED_AT })),
});
const rows = (page: Page) => page.getByTestId('audiobooks').getByTestId('book-row');
const catalogRows = (page: Page) => page.getByTestId('cadence-catalog').getByTestId('book-row');
const catalogRowOf = (page: Page, title: string) =>
  catalogRows(page).filter({ hasText: title }).first();
const session = () => login(USERNAME as string, PASSWORD as string);

Given('the server stores a bookshelf', async ({ page }) => {
  fakeShelf = new Map();
  fakePending = new Map();
  await page.route(
    (url) => url.pathname.endsWith('/Cadence/Books/Shelf/Pending'),
    async (route) => {
      const req = route.request();
      if (req.method() !== 'DELETE') return route.fulfill({ status: 405 });
      const title = new URL(req.url()).searchParams.get('title') ?? '';
      if (!title) return route.fulfill({ status: 400, body: 'title required' });
      fakePending.delete(title);
      return route.fulfill({ status: 204 });
    },
  );
  await page.route('**/Cadence/Config', (route) =>
    route.fulfill({
      json: { BookShelf: true, BookDiscover: true, LidarrProxy: false, DeezerImport: false },
    }),
  );
  await page.route(
    (url) => url.pathname.endsWith('/Cadence/Books/Shelf'),
    async (route) => {
      const req = route.request();
      if (req.method() === 'GET') return route.fulfill({ json: shelfJson() });
      if (req.method() === 'POST') {
        const body = req.postDataJSON() as { ItemIds?: string[] };
        for (const id of body.ItemIds ?? []) if (!fakeShelf.has(id)) fakeShelf.set(id, ADDED_AT);
        return route.fulfill({ json: shelfJson() });
      }
      return route.fulfill({ status: 405 });
    },
  );
  await page.route(/\/Cadence\/Books\/[^/]+\/Shelf$/, async (route) => {
    const req = route.request();
    const id = decodeURIComponent(
      new URL(req.url()).pathname.split('/Cadence/Books/')[1].split('/')[0],
    );
    if (req.method() === 'PUT') {
      if (!fakeShelf.has(id)) fakeShelf.set(id, ADDED_AT);
      return route.fulfill({ json: { ItemId: id, AddedAt: fakeShelf.get(id) } });
    }
    if (req.method() === 'DELETE') {
      fakeShelf.delete(id);
      return route.fulfill({ status: 204 });
    }
    return route.fulfill({ status: 405 });
  });
});

Given('I have not started, finished or shortlisted any book', async ({ page }) => {
  // Real server state: every fixture book unplayed, unsaved, unhearted — so the
  // one-time seeding of a bookshelf from past listening has nothing to add.
  await resetAllBooks(await session());
  await page.evaluate(() => {
    for (const key of Object.keys(localStorage))
      if (key.startsWith('cadence.books.shelf-seeded')) localStorage.removeItem(key);
  });
});

Given('{string} is on my bookshelf', async ({ page: _page }, title: string) => {
  fakeShelf.set(await bookGroupId(await session(), title), ADDED_AT);
});

Then('my bookshelf is empty and invites me to the Discover tab', async ({ page, $testInfo }) => {
  const empty = page.getByTestId('bookshelf-empty');
  await expect(empty).toBeVisible({ timeout: DATA_WAIT });
  await expect(empty).toContainText(
    'You haven’t added any books to your bookshelf yet. Find great books on the Discover tab!',
  );
  await expect(empty.getByRole('link', { name: /Discover/ })).toHaveAttribute(
    'href',
    /\/discover\/books$/,
  );
  await page.screenshot({ path: $testInfo.outputPath('bookshelf-empty.png') });
});

Then('no book rows are listed', async ({ page }) => {
  await expect(rows(page)).toHaveCount(0);
});

When('I browse everything on Cadence', async ({ page }) => {
  await page.getByTestId('bookshelf-browse-cadence').first().click();
  await expect(page).toHaveURL(/\/audiobooks\/cadence$/, { timeout: DATA_WAIT });
});

Then('I see the Cadence catalog with books', async ({ page, $testInfo }) => {
  await expect(page.getByTestId('cadence-catalog')).toBeVisible({ timeout: DATA_WAIT });
  await expect(catalogRows(page).first()).toBeAttached({ timeout: DATA_WAIT });
  expect(await catalogRows(page).count()).toBeGreaterThan(1);
  await page.screenshot({ path: $testInfo.outputPath('cadence-catalog.png') });
});

When('I add {string} to my bookshelf from the catalog', async ({ page }, title: string) => {
  const row = catalogRowOf(page, title);
  await expect(row).toBeVisible({ timeout: DATA_WAIT });
  await row.getByRole('button', { name: `Add ${title} to your bookshelf` }).click();
});

Then('the server holds {string} on my bookshelf', async ({ page: _page }, title: string) => {
  const id = await bookGroupId(await session(), title);
  await expect(() => expect(fakeShelf.has(id)).toBe(true)).toPass({ timeout: DATA_WAIT });
});

Then('the server holds no bookshelf entry for {string}', async ({ page: _page }, title: string) => {
  const id = await bookGroupId(await session(), title);
  await expect(() => expect(fakeShelf.has(id)).toBe(false)).toPass({ timeout: DATA_WAIT });
});

Then(
  'the catalog row for {string} says it is on my bookshelf',
  async ({ page, $testInfo }, title: string) => {
    const row = catalogRowOf(page, title);
    await expect(
      row.getByRole('button', { name: `Remove ${title} from your bookshelf` }),
    ).toBeVisible({ timeout: DATA_WAIT });
    await page.screenshot({ path: $testInfo.outputPath('cadence-catalog-added.png') });
  },
);

When('I go back to my bookshelf', async ({ page }) => {
  // The catalog page's own back button — the LAST one, since Ionic keeps the
  // earlier pages mounted in the outlet.
  await page.locator('ion-back-button').last().click();
  await expect(page).toHaveURL(/\/audiobooks$/, { timeout: DATA_WAIT });
});

When('I type {string} into the audiobook search', async ({ page }, term: string) => {
  await page.getByTestId('audiobook-search').locator('input').fill(term);
});

Then(
  '{string} is offered under {string}',
  async ({ page, $testInfo }, title: string, heading: string) => {
    const section = page.getByTestId('bookshelf-also-on-cadence');
    await expect(section.getByRole('heading', { name: heading })).toBeVisible({
      timeout: DATA_WAIT,
    });
    await expect(section.getByTestId('book-row').filter({ hasText: title })).toBeVisible();
    await page.screenshot({ path: $testInfo.outputPath('bookshelf-search-also-on-cadence.png') });
  },
);

Then('no bookshelf result is listed', async ({ page }) => {
  await expect(page.getByTestId('bookshelf-results').getByTestId('book-row')).toHaveCount(0);
});

When('I add {string} from the Also on Cadence results', async ({ page }, title: string) => {
  await page
    .getByTestId('bookshelf-also-on-cadence')
    .getByRole('button', { name: `Add ${title} to your bookshelf` })
    .click();
});

When('I play {string} from the catalog', async ({ page }, title: string) => {
  await catalogRowOf(page, title).getByTestId('book-row-play').click();
});

Then("the book's page says it is on my bookshelf", async ({ page }) => {
  const toggle = page.getByTestId('book-shelf-toggle').last();
  await expect(toggle).toHaveAttribute('aria-pressed', 'true', { timeout: DATA_WAIT });
  await expect(toggle).toHaveAccessibleName('Remove from your bookshelf');
});

When('I remove the book from my bookshelf on its page', async ({ page }) => {
  await page.getByTestId('book-shelf-toggle').last().click();
});

Then('the books tab is titled {string}', async ({ page }, title: string) => {
  await expect(page.getByTestId('page-title').last()).toHaveText(title, { timeout: DATA_WAIT });
  await expect(page.getByTestId('nav-audiobooks')).toContainText(title);
});

Given(
  'I asked Cadence to add {string} by {string}',
  async ({ page: _page }, title: string, author: string) => {
    fakePending.set(title, author);
  },
);

Then('{string} is listed as coming to my bookshelf', async ({ page, $testInfo }, title: string) => {
  const section = page.getByTestId('shelf-pending');
  await expect(section.getByRole('heading', { name: 'Coming to your bookshelf' })).toBeVisible({
    timeout: DATA_WAIT,
  });
  const row = section.getByTestId('shelf-pending-row').filter({ hasText: title });
  await expect(row).toBeVisible();
  await expect(row).toContainText('being added to Cadence');
  await page.screenshot({ path: $testInfo.outputPath('bookshelf-pending.png') });
});

When('I withdraw my request for {string}', async ({ page }, title: string) => {
  await page
    .getByTestId('shelf-pending')
    .getByRole('button', { name: `Not coming after all: remove ${title} from your requests` })
    .click();
});

Then('the server holds no request for {string}', async ({ page: _page }, title: string) => {
  await expect(() => expect(fakePending.has(title)).toBe(false)).toPass({ timeout: DATA_WAIT });
});

Then('nothing is listed as coming to my bookshelf', async ({ page }) => {
  await expect(page.getByTestId('shelf-pending')).toHaveCount(0, { timeout: DATA_WAIT });
});
