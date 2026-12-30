import { createBdd } from 'playwright-bdd';
import { expect, type Page, type TestInfo } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { DATA_WAIT } from './timeouts';
import { navigate } from './app-shell.steps';
import { installDiscoverFakes } from './discover.steps';
import { audiobookParts, bookGroupId, login, logout } from './jellyfinApi';

const { Given, When, Then } = createBdd();

/**
 * A fake CadenceConfig plugin for Discover books, at the network edge: the
 * `/Cadence/Books/Discover/*` endpoints (trending, popular new, new releases,
 * search, a book, editions, status, grab) answer from the fixtures below, shaped
 * exactly as the shared contract describes. Sign-in and the Jellyfin library
 * stay REAL — "Harbor Winds" is the hermetic server's own fixture audiobook
 * (scripts/e2e-fixtures.sh), so its "Already on Cadence" card opens the real
 * book page by the real item id, looked up at scenario start.
 */
const ON = 'OnCadence';
const OFF = 'NotOnCadence';

const base = {
  Cover: null,
  Readers: null,
  Rating: null,
  RatingsCount: null,
  HasAudiobook: null,
  Genres: [] as string[],
  Url: null,
  JellyfinItemId: null,
};

const saltRoad = {
  ...base,
  Source: 'Hardcover',
  Key: 'hc:101',
  Title: 'The Salt Road',
  Author: 'Mira Castellan',
  Year: 2024,
  ReleaseDate: '2024-03-05',
  AudioSeconds: 37_800, // 10h 30m
  Readers: 16_400,
  Rating: 4.42,
  RatingsCount: 1_200,
  HasAudiobook: true,
  Genres: ['Fantasy', 'Adventure', 'Epic', 'Quest'],
  Url: 'https://hardcover.app/books/the-salt-road',
  Availability: OFF,
};
const trendingBooks = (harborWindsId: string) => [
  {
    ...base,
    Source: 'Hardcover',
    Key: 'hc:100',
    Title: 'Harbor Winds',
    Author: 'Mara Quill',
    Year: 2022,
    Availability: ON,
    JellyfinItemId: harborWindsId,
  },
  saltRoad,
  {
    ...base,
    Source: 'Hardcover',
    Key: 'hc:102',
    Title: 'Glass Orchard',
    Author: 'Teodor Blum',
    Year: 2023,
    Rating: 3.9,
    Availability: OFF,
  },
  {
    ...base,
    Source: 'Hardcover',
    Key: 'hc:103',
    Title: 'Night Ferry',
    Author: 'Sol Marek',
    Year: 2025,
    Availability: 'BeingAdded',
  },
  {
    ...base,
    Source: 'Hardcover',
    Key: 'hc:104',
    Title: 'Paper Moons',
    Author: 'Ida Fenn',
    Year: 2026,
    HasAudiobook: false,
    Availability: OFF,
  },
];
const popularNew = [
  {
    ...base,
    Source: 'Hardcover',
    Key: 'hc:201',
    Title: 'Tidewater Rising',
    Author: 'Oriel Marsh',
    Year: 2026,
    ReleaseDate: '2026-12-12',
    Readers: 2_300,
    Rating: 4.1,
    HasAudiobook: true,
    Availability: OFF,
  },
];
const newReleases = {
  Books: [
    {
      ...base,
      Source: 'Hardcover',
      Key: 'hc:301',
      Title: 'Fathom Lines',
      Author: 'Mara Quill',
      Year: 2026,
      HasAudiobook: true,
      Availability: OFF,
    },
  ],
  Authors: 3,
};
/** Long enough to overflow a six-line clamp at any width (so "More" shows). */
const DESCRIPTION = [
  'Mira Castellan’s debut follows a caravan of salt traders across a drowned continent.',
  'When the tide maps fail, the youngest navigator must read the stars her grandmother forbade.',
  'A story of salt and memory, of roads that move and the people who refuse to.',
  'Across three seasons the caravan loses its leader, its map and very nearly its nerve,',
  'and finds in the ruins of the old coast a city that remembers them.',
  'The Salt Road has been praised for its patient world-building and its refusal of easy villains;',
  'every chapter ends a little further from home.',
  'The audiobook is read in a single unhurried voice that lets the long desert silences stand,',
  'and the second half, in which the caravan splits and the navigator walks on alone,',
  'is the stretch most readers say they could not put down.',
  'The sequel, Low Tide, picks up a year later on the far shore.',
]
  .join(' ')
  .repeat(2);

const editions = {
  'The Salt Road': {
    Editions: [
      {
        Id: 'e-salt-m4b',
        Title: 'The Salt Road (Unabridged)',
        Author: 'Mira Castellan',
        Narrator: 'Ines Varga',
        Format: 'm4b',
        Length: '11h 20m',
        Size: '320 MB',
        Seeders: 42,
        TorrentLink: 'https://mam/t/salt-m4b',
      },
      {
        Id: 'e-salt-mp3',
        Title: 'The Salt Road',
        Author: 'Mira Castellan',
        Narrator: 'Bo Hallen',
        Format: 'mp3',
        Length: null,
        Size: '410 MB',
        Seeders: 7,
        TorrentLink: 'https://mam/t/salt-mp3',
      },
    ],
  },
  'Glass Orchard': {
    Editions: [],
    Error: 'BookGrab’s MyAnonamouse session isn’t valid — refresh the session cookie in BookGrab',
  },
};

// Live wire shapes (plugin 0.0.0.52): .NET drops null keys — no Hint / Error key
// when there is none.
const READY = { State: 'Ready', Message: 'Ready to add books' };
const SESSION_PROBLEM = {
  State: 'SessionProblem',
  Message: 'BookGrab has no MyAnonamouse session',
  Hint: 'Refresh the session cookie in BookGrab.',
};
const GRAB_REFUSED = {
  Error: 'BookGrab’s MyAnonamouse session isn’t valid — refresh it',
  Code: 'MAM_AUTH',
};

/** What the scenario's BookGrab is like: healthy by default. */
let status: typeof READY | typeof SESSION_PROBLEM = READY;
let refuseGrabs = false;
/** Every TorrentLink the fake plugin was asked to grab. */
let grabs: string[] = [];

/** The hermetic server's real item id for the fixture book, so the on-Cadence
 * card's Open reaches a REAL library page. */
async function harborWindsItemId(): Promise<string> {
  const s = await login(process.env.TEST_USERNAME ?? '', process.env.TEST_PASSWORD ?? '');
  try {
    return await bookGroupId(s, 'Harbor Winds');
  } finally {
    await logout(s.token);
  }
}

const allBooks = (id: string) => [...trendingBooks(id), ...popularNew, ...newReleases.Books];

async function installBookFakes(page: Page, flags: Record<string, boolean>) {
  status = READY;
  refuseGrabs = false;
  grabs = [];
  const id = await harborWindsItemId();
  // The music fakes too: the Discover tab is where books are entered from.
  await installDiscoverFakes(page);
  // Registered AFTER the music fakes so this Config answer wins.
  await page.route(
    (url) => url.pathname.endsWith('/Cadence/Config'),
    (route) => route.fulfill({ json: { Storyteller: false, ...flags } }),
  );
  await page.route(
    (url) => url.pathname.includes('/Cadence/Books/Discover/'),
    (route) => {
      const req = route.request();
      const url = new URL(req.url());
      const path = decodeURIComponent(url.pathname.split('/Cadence/Books/Discover')[1]);
      if (path === '/Grab' && req.method() === 'POST') {
        const body = req.postDataJSON() as { TorrentLink: string };
        if (refuseGrabs) return route.fulfill({ status: 502, json: GRAB_REFUSED });
        grabs.push(body.TorrentLink);
        return route.fulfill({ json: { Duplicate: false, Message: 'Queued' } });
      }
      const answer = catalogAnswer(path, url.searchParams, id);
      return answer ? route.fulfill({ json: answer }) : route.fulfill({ status: 404, json: {} });
    },
  );
}

/** What the fake plugin says readers did with the fixture book on Cadence:
 * a count, a named rating, and one the caller is part of. */
const communityItems = (id: string) => {
  const base = {
    ItemId: id,
    Title: 'Harbor Winds',
    Author: 'Mara Quill',
    At: '2026-12-29T12:00:00Z',
  };
  return [
    { ...base, Kind: 'Finished', Readers: 3, UserName: null, Rating: null, Mine: false },
    { ...base, Kind: 'Rated', Readers: 1, UserName: 'mara', Rating: 5, Mine: false },
    { ...base, Kind: 'Reading', Readers: 2, UserName: null, Rating: null, Mine: true },
  ];
};

/** The fake plugin's GET answers: the shelves, BookGrab's health, a search, a
 * book by key and a title's editions. Null = not an endpoint we fake. */
function catalogAnswer(path: string, params: URLSearchParams, id: string): unknown {
  const fixed: Record<string, unknown> = {
    '/Community': { Items: communityItems(id) },
    '/Trending': { Books: trendingBooks(id) },
    '/PopularNew': { Books: popularNew },
    '/NewReleases': newReleases,
    '/Status': status,
  };
  if (path in fixed) return fixed[path];
  if (path === '/Search') {
    const q = (params.get('q') ?? '').toLowerCase();
    const hit = (b: { Title: string; Author: string }) =>
      b.Title.toLowerCase().includes(q) || b.Author.toLowerCase().includes(q);
    return { Books: allBooks(id).filter(hit) };
  }
  if (path.startsWith('/Book/')) {
    const book = allBooks(id).find((b) => b.Key === path.slice('/Book/'.length));
    return book ? { ...book, Description: book.Key === 'hc:101' ? DESCRIPTION : null } : null;
  }
  if (path === '/Editions') {
    const title = params.get('title') ?? '';
    return editions[title as keyof typeof editions] ?? { Editions: [] };
  }
  return null;
}

/** Where a review screenshot goes: E2E_SHOTS_DIR when set (the reviewer's
 * folder), else the test's own output dir. Named by project so phone and
 * desktop never overwrite each other. */
function shot(testInfo: TestInfo, name: string): string {
  const dir = process.env.E2E_SHOTS_DIR;
  if (dir) {
    mkdirSync(dir, { recursive: true });
    return join(dir, `${name}-${testInfo.project.name}.png`);
  }
  return testInfo.outputPath(`${name}-${testInfo.project.name}.png`);
}

const bookCard = (page: Page, title: string) =>
  page.locator(`[data-testid="discover-card"][data-kind="book"][data-name="${title}"]`).first();

/** Is the element's whole text visible (nothing clipped by its box)? */
const clipped = (el: Element) =>
  el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1;

Given('the server offers Discover books', async ({ page }) => {
  await installBookFakes(page, {
    LidarrProxy: true,
    DeezerImport: true,
    Discover: true,
    BookDiscover: true,
    BookGrab: true,
  });
});

Given('the server offers Discover books with a community feed', async ({ page }) => {
  await installBookFakes(page, {
    LidarrProxy: true,
    DeezerImport: true,
    Discover: true,
    BookDiscover: true,
    BookGrab: true,
    BookCommunity: true,
  });
});

Given('the server offers Discover books only', async ({ page }) => {
  await installBookFakes(page, { BookDiscover: true, BookGrab: true });
});

Given('BookGrab refuses every download', async () => {
  refuseGrabs = true;
});

Given('BookGrab has a MyAnonamouse session problem', async () => {
  status = SESSION_PROBLEM;
});

/** In-app, like a user: the Discover tab, then its Books entry card. Ionic's
 * outlet drops a click now and then, so the tap is verified and re-issued. */
When('I open Discover books', async ({ page }) => {
  await navigate(page, 'Discover');
  const entry = page.getByTestId('discover-books-entry-action');
  await expect(entry).toBeVisible({ timeout: DATA_WAIT });
  await expect(async () => {
    await entry.click().catch(() => undefined);
    await expect(page).toHaveURL(/\/discover\/books$/, { timeout: 3_000 });
  }).toPass({ timeout: DATA_WAIT });
  await expect(page.getByTestId('discover-books-search')).toBeVisible({ timeout: DATA_WAIT });
});

Then('I see the trending books with their Cadence status', async ({ page, $testInfo }) => {
  const row = page.getByTestId('discover-books-trending-row');
  await expect(row).toBeVisible({ timeout: DATA_WAIT });
  const expectCard = async (name: string, status: string, action: string | null) => {
    const c = bookCard(page, name);
    await expect(c.getByTestId('discover-kicker')).toHaveText('Trending on Hardcover');
    await expect(c.getByTestId('discover-status')).toHaveText(status);
    if (action) await expect(c.getByTestId('discover-action')).toHaveText(action);
    else await expect(c.getByTestId('discover-action')).toHaveCount(0);
  };
  await expectCard('Harbor Winds', 'Already on Cadence', 'Open');
  await expectCard('The Salt Road', 'Not on Cadence yet', 'Add to Cadence');
  await expectCard('Night Ferry', 'Being added to Cadence', null);
  await expect(bookCard(page, 'Night Ferry').getByTestId('discover-badge')).toBeVisible();
  await expectCard('Paper Moons', 'No audiobook edition exists yet', null);
  // The meta line: the audiobook's length first, a one-decimal rating, compact readers.
  await expect(bookCard(page, 'The Salt Road').getByTestId('discover-meta')).toHaveText(
    '10h 30m · ★ 4.4 · 16k readers',
  );
  // The other shelves are there too, as page sections, in order.
  const headings = page.getByTestId('discover-books').getByRole('heading', { level: 2 });
  await expect(headings).toHaveText([
    'New from authors on Cadence',
    'Popular new releases',
    'Trending on Hardcover',
  ]);
  await expect(bookCard(page, 'Tidewater Rising').getByTestId('discover-kicker')).toHaveText(
    'New release · Dec 12',
  );
  await expect(bookCard(page, 'Fathom Lines').getByTestId('discover-kicker')).toHaveText(
    'New release · 2026',
  );
  await expect(page.getByTestId('bookgrab-banner')).toHaveCount(0);
  await page.screenshot({ path: shot($testInfo, 'discover-books'), fullPage: false });
});

Then('the book shelves are laid out as grids with portrait covers', async ({ page }) => {
  const row = page.getByTestId('discover-books-trending-row');
  await expect(row).toBeVisible({ timeout: DATA_WAIT });
  expect(await row.evaluate((el) => getComputedStyle(el).display)).toBe('grid');
  const art = await bookCard(page, 'The Salt Road').locator('.dcard__art').boundingBox();
  expect(art && art.height > art.width * 1.4).toBe(true); // 2:3, never a square
  const width = await page
    .getByTestId('discover-books')
    .evaluate((el) => el.getBoundingClientRect().width);
  expect(width).toBeLessThanOrEqual(1100);
});

Then(
  'the trending books shelf scrolls sideways with every status fully readable',
  async ({ page }) => {
    const row = page.getByTestId('discover-books-trending-row');
    await expect(row).toBeVisible({ timeout: DATA_WAIT });
    await row.scrollIntoViewIfNeeded();
    const layout = await row.evaluate((el) => ({
      overflowX: getComputedStyle(el).overflowX,
      snap: getComputedStyle(el).scrollSnapType,
      scrollable: el.scrollWidth > el.clientWidth,
    }));
    expect(layout.overflowX).toBe('auto');
    expect(layout.snap).toContain('x');
    expect(layout.scrollable).toBe(true);
    const viewport = page.viewportSize()?.width ?? 390;
    for (const name of ['Harbor Winds', 'The Salt Road', 'Night Ferry', 'Paper Moons']) {
      const c = bookCard(page, name);
      await c.scrollIntoViewIfNeeded();
      const box = await c.boundingBox();
      expect(box && box.width <= viewport).toBe(true);
      expect(await c.getByTestId('discover-status').evaluate(clipped)).toBe(false);
      const art = await c.locator('.dcard__art').boundingBox();
      expect(art && art.height > art.width * 1.4).toBe(true);
      const action = c.getByTestId('discover-action').or(c.getByTestId('discover-badge'));
      if (await action.count()) {
        const abox = await action.first().boundingBox();
        expect(abox && abox.height >= 44).toBe(true);
      }
    }
  },
);

When(
  'I add the book {string} to Cadence from its trending card',
  async ({ page }, name: string) => {
    const c = bookCard(page, name);
    await expect(c).toBeVisible({ timeout: DATA_WAIT });
    await c.scrollIntoViewIfNeeded();
    await expect(c.getByTestId('discover-action')).toHaveText('Add to Cadence');
    await c.getByTestId('discover-action').click();
    await expect(page.getByTestId('editions-sheet')).toBeVisible({ timeout: DATA_WAIT });
  },
);

Then(
  'the editions sheet lists the editions of {string} with the best match first',
  async ({ page, $testInfo }, title: string) => {
    const sheet = page.getByTestId('editions-sheet');
    await expect(sheet.getByTestId('editions-title')).toHaveText(`Add ${title} to Cadence`);
    await expect(sheet).toContainText(
      'Editions via BookGrab — pick one and it downloads into the Books library.',
    );
    const rows = sheet.getByTestId('edition-row');
    await expect(rows).toHaveCount(2, { timeout: DATA_WAIT });
    await expect(rows.nth(0).getByTestId('edition-label')).toHaveText(
      'm4b · Ines Varga · 11h 20m · 320 MB · 42 seeders',
    );
    await expect(rows.nth(0).getByTestId('edition-best')).toHaveText('Best match');
    await expect(rows.nth(1).getByTestId('edition-label')).toHaveText(
      'mp3 · Bo Hallen · 410 MB · 7 seeders',
    );
    await expect(rows.nth(1).getByTestId('edition-best')).toHaveCount(0);
    for (const i of [0, 1]) {
      const box = await rows.nth(i).getByTestId('edition-pick').boundingBox();
      expect(box && box.height >= 44).toBe(true);
    }
    await page.screenshot({ path: shot($testInfo, 'discover-editions'), fullPage: false });
  },
);

Then('the editions sheet sits at the bottom of the phone screen', async ({ page }) => {
  const viewport = page.viewportSize() ?? { width: 390, height: 844 };
  const box = await page.getByTestId('editions-sheet').boundingBox();
  expect(box && box.x >= 0 && box.x + box.width <= viewport.width + 1).toBe(true);
  // A bottom sheet: its lower edge is the screen's lower edge.
  expect(box && Math.abs(box.y + box.height - viewport.height) <= 2).toBe(true);
  // Not a full-screen card: there is page above it.
  expect(box && box.y > 40).toBe(true);
});

When('I pick the best match', async ({ page }) => {
  await page.getByTestId('editions-sheet').getByTestId('edition-pick').first().click();
});

Then('the {string} book card reads {string}', async ({ page }, name: string, status: string) => {
  await expect(bookCard(page, name).getByTestId('discover-status')).toHaveText(status, {
    timeout: DATA_WAIT,
  });
});

Then('BookGrab was asked to download {string}', async ({ page }, link: string) => {
  await expect(() => expect(grabs).toContain(link)).toPass({ timeout: DATA_WAIT });
  // …and the sheet closed on success.
  await expect(page.getByTestId('editions-sheet')).toHaveCount(0, { timeout: DATA_WAIT });
});

Then('the editions sheet says {string} and offers Try again', async ({ page }, message: string) => {
  const error = page.getByTestId('editions-sheet').getByTestId('editions-error');
  await expect(error).toBeVisible({ timeout: DATA_WAIT });
  await expect(error).toContainText(message);
  await expect(error.getByRole('button', { name: 'Try again' })).toBeVisible();
  await expect(page.getByTestId('edition-row')).toHaveCount(0);
  // Red, as the contract asks: the sentence is painted in the danger token.
  const painted = await error.locator('p').evaluate((el) => {
    const hex = getComputedStyle(el).getPropertyValue('--cad-danger').trim();
    const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
    const rgb = m
      ? `rgb(${parseInt(m[1], 16)}, ${parseInt(m[2], 16)}, ${parseInt(m[3], 16)})`
      : hex;
    return { color: getComputedStyle(el).color, danger: rgb };
  });
  expect(painted.color).toBe(painted.danger);
});

Then(
  'the picked edition reads {string} with {string}',
  async ({ page }, badge: string, message: string) => {
    const row = page.getByTestId('edition-row').first();
    await expect(row.getByTestId('edition-failed')).toHaveText(badge, { timeout: DATA_WAIT });
    await expect(row.getByTestId('edition-error')).toContainText(message);
    await expect(row.getByTestId('edition-retry')).toHaveText('Try again');
    expect(grabs).toEqual([]);
  },
);

Then('a danger toast says {string}', async ({ page }, message: string) => {
  const toast = page.locator('ion-toast').filter({ hasText: message });
  await expect(toast).toBeVisible({ timeout: DATA_WAIT });
  await expect(toast).toHaveClass(/ion-color-danger/);
});

Then('the editions sheet is still open', async ({ page }) => {
  await expect(page.getByTestId('editions-sheet')).toBeVisible();
});

Then('a banner reads {string}', async ({ page }, text: string) => {
  await expect(page.getByTestId('bookgrab-banner')).toHaveText(text, { timeout: DATA_WAIT });
});

Then('every book Add button reads {string} and is disabled', async ({ page }, label: string) => {
  const row = page.getByTestId('discover-books-trending-row');
  await expect(row).toBeVisible({ timeout: DATA_WAIT });
  const adds = page
    .getByTestId('discover-books')
    .locator('[data-testid="discover-action"][data-action="add"]');
  await expect(adds.first()).toBeVisible({ timeout: DATA_WAIT });
  const n = await adds.count();
  expect(n).toBeGreaterThan(0);
  for (let i = 0; i < n; i++) {
    await expect(adds.nth(i)).toHaveText(label);
    await expect(adds.nth(i)).toBeDisabled();
  }
  // The status sentence itself is unchanged.
  await expect(bookCard(page, 'The Salt Road').getByTestId('discover-status')).toHaveText(
    'Not on Cadence yet',
  );
});

When('I search the audiobooks for {string}', async ({ page }, term: string) => {
  await page.getByTestId('audiobook-search').locator('input').fill(term);
  await expect(page.getByTestId('audiobook-no-matches')).toBeVisible({ timeout: DATA_WAIT });
});

Then('I land on Discover books searching for {string}', async ({ page }, q: string) => {
  await expect(page).toHaveURL(new RegExp(`/discover/books\\?q=${encodeURIComponent(q)}$`), {
    timeout: DATA_WAIT,
  });
  // The accessible input (see discover.steps searchInput): a redirected deep link
  // can leave a stale duplicate page behind the live one.
  await expect(page.getByTestId('discover-books-search').getByRole('searchbox')).toHaveValue(q, {
    timeout: DATA_WAIT,
  });
  await expect(page.getByTestId('discover-books-results')).toBeVisible({ timeout: DATA_WAIT });
});

When('I open the {string} book page from Discover books', async ({ page }, title: string) => {
  const c = bookCard(page, title);
  await expect(c).toBeVisible({ timeout: DATA_WAIT });
  await c.scrollIntoViewIfNeeded();
  await expect(async () => {
    await c
      .getByTestId('discover-card-open')
      .click()
      .catch(() => undefined);
    await expect(page).toHaveURL(/\/discover\/books\/hc%3A101$/, { timeout: 3_000 });
  }).toPass({ timeout: DATA_WAIT });
  await expect(page.getByTestId('discover-book')).toBeVisible({ timeout: DATA_WAIT });
});

Then(
  'the book page says {string}, {string} and {string}',
  async ({ page, $testInfo }, kicker: string, author: string, status: string) => {
    await expect(page.getByTestId('discover-book-title')).toHaveText('The Salt Road');
    await expect(page.getByTestId('discover-book-kicker')).toHaveText(kicker);
    await expect(page.getByTestId('discover-book-author')).toHaveText(author);
    await expect(page.getByTestId('discover-book-meta')).toHaveText(
      '10h 30m · ★ 4.4 · 16k readers',
    );
    await expect(page.getByTestId('discover-book-status')).toHaveText(status);
    await expect(page.getByTestId('discover-book-action')).toHaveText('Add to Cadence');
    await expect(page.getByTestId('discover-book-description')).toContainText(
      'Mira Castellan’s debut',
      { timeout: DATA_WAIT },
    );
    await page.screenshot({ path: shot($testInfo, 'discover-book'), fullPage: false });
  },
);

Then(
  'the book page shows its description with {string} that expands it',
  async ({ page }, label: string) => {
    const desc = page.getByTestId('discover-book-description');
    const more = page.getByTestId('discover-book-more');
    await expect(more).toHaveText(label, { timeout: DATA_WAIT });
    const before = (await desc.boundingBox())?.height ?? 0;
    await more.click();
    await expect(more).toHaveText('Less');
    await expect.poll(async () => (await desc.boundingBox())?.height ?? 0).toBeGreaterThan(before);
  },
);

Then(
  'the book page shows {int} genres and a {string} link',
  async ({ page }, count: number, label: string) => {
    await expect(page.getByTestId('discover-book-genres').locator('li')).toHaveCount(count);
    const link = page.getByTestId('discover-book-link');
    await expect(link).toHaveText(label);
    await expect(link).toHaveAttribute('href', 'https://hardcover.app/books/the-salt-road');
    await expect(link).toHaveAttribute('target', '_blank');
  },
);

Then("the book page fits the phone's width", async ({ page }) => {
  const viewport = page.viewportSize()?.width ?? 390;
  for (const part of [
    page.getByTestId('discover-book-title'),
    page.getByTestId('discover-book-status'),
    page.getByTestId('discover-book-action'),
    page.getByTestId('discover-book-genres'),
    page.getByTestId('discover-book-description'),
  ]) {
    await part.scrollIntoViewIfNeeded();
    const box = await part.boundingBox();
    expect(box && box.x >= 0 && box.x + box.width <= viewport + 1).toBe(true);
  }
  expect(await page.getByTestId('discover-book-status').evaluate(clipped)).toBe(false);
  const art = await page.locator('.dbook__cover').boundingBox();
  expect(art && art.height > art.width * 1.4).toBe(true);
});

When('I open {string} from its trending card', async ({ page }, title: string) => {
  const c = bookCard(page, title);
  await expect(c.getByTestId('discover-action')).toHaveText('Open', { timeout: DATA_WAIT });
  await c.scrollIntoViewIfNeeded();
  await c.getByTestId('discover-action').click();
});

Then('I am on the library page of {string}', async ({ page }, title: string) => {
  await expect(page).toHaveURL(/\/audiobook\//, { timeout: DATA_WAIT });
  const detail = page.getByTestId('book-detail');
  await expect(detail).toBeVisible({ timeout: DATA_WAIT });
  await expect(detail).toContainText(title);
});

Then('the Books entry card leads to Discover books', async ({ page }) => {
  const entry = page.getByTestId('discover-books-entry');
  await expect(entry).toBeVisible({ timeout: DATA_WAIT });
  await expect(entry).toContainText('Books');
  await expect(entry).toContainText(
    'Audiobooks trending now, new from your authors, and anything you search for',
  );
  await expect(async () => {
    await entry
      .getByTestId('discover-books-entry-action')
      .click()
      .catch(() => undefined);
    await expect(page).toHaveURL(/\/discover\/books$/, { timeout: 3_000 });
  }).toPass({ timeout: DATA_WAIT });
});

Then("the Books tab's compass leads to Discover books", async ({ page }) => {
  const compass = page.locator('[data-testid="audiobooks-discover"]:visible');
  await expect(compass).toBeVisible({ timeout: DATA_WAIT });
  await expect(async () => {
    await compass.click().catch(() => undefined);
    await expect(page).toHaveURL(/\/discover\/books$/, { timeout: 3_000 });
  }).toPass({ timeout: DATA_WAIT });
  await expect(page.getByTestId('discover-books-search')).toBeVisible({ timeout: DATA_WAIT });
});

Then('I land on Discover books', async ({ page }) => {
  await expect(page).toHaveURL(/\/discover\/books$/, { timeout: DATA_WAIT });
  await expect(page.getByTestId('discover-books-trending-row')).toBeVisible({
    timeout: DATA_WAIT,
  });
});

/** "10h 30m" / "45m" — the app's compact length (bookLength.audioLengthLabel). */
function compactLength(seconds: number): string {
  const totalMin = Math.round(seconds / 60);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (h > 0) return m > 0 ? `${h}h ${m}m` : `${h}h`;
  return `${m}m`;
}

Then('the {string} row shows the book’s length', async ({ page, $testInfo }, title: string) => {
  // The expected length comes from the REAL fixture parts' run times.
  const s = await login(process.env.TEST_USERNAME ?? '', process.env.TEST_PASSWORD ?? '');
  let expected: string;
  try {
    const parts = await audiobookParts(s, title);
    expect(parts.length).toBeGreaterThan(0);
    expected = compactLength(parts.reduce((sum, p) => sum + p.Duration, 0));
  } finally {
    await logout(s.token);
  }
  const row = page.getByTestId('audiobooks').getByTestId('book-row').filter({ hasText: title });
  await expect(row.first()).toBeVisible({ timeout: DATA_WAIT });
  const length = row.first().getByTestId('book-row-length');
  await expect(length).toHaveText(`· ${expected}`);
  // The row's meta line still ellipsizes as one line (nothing wraps or spills).
  const meta = row.first().locator('.book-row__meta-text');
  const style = await meta.evaluate((el) => ({
    nowrap: getComputedStyle(el).whiteSpace,
    overflow: getComputedStyle(el).textOverflow,
  }));
  expect(style.nowrap).toBe('nowrap');
  expect(style.overflow).toBe('ellipsis');
  await page.screenshot({ path: shot($testInfo, 'books-tab-length'), fullPage: false });
});

Then(
  'the {string} card’s meta line reads {string}',
  async ({ page }, title: string, meta: string) => {
    await expect(bookCard(page, title).getByTestId('discover-meta')).toHaveText(meta, {
      timeout: DATA_WAIT,
    });
  },
);

Then(
  'the community shelf tells what readers did with {string}',
  async ({ page, $testInfo }, title: string) => {
    const shelf = page.getByTestId('discover-books-community');
    await expect(shelf).toBeVisible({ timeout: DATA_WAIT });
    await expect(shelf.getByRole('heading', { name: 'From the community' })).toBeVisible();
    // It leads the page: the first section a reader sees.
    await expect(
      page.getByTestId('discover-books').getByRole('heading', { level: 2 }).first(),
    ).toHaveText('From the community');
    const cards = shelf.locator(`[data-testid="discover-card"][data-name="${title}"]`);
    await expect(cards).toHaveCount(3);
    await expect(cards.nth(0).getByTestId('discover-kicker')).toHaveText('From the community');
    await expect(shelf.getByTestId('discover-meta')).toHaveText([
      '3 readers have finished this',
      'mara gave this 5 stars',
      'You and 1 other are reading this',
    ]);
    // (The fixture books carry no cover image, so art is asserted in unit tests.)
    await page.screenshot({ path: shot($testInfo, 'discover-books-community'), fullPage: false });
  },
);

When('I open {string} from its community card', async ({ page }, title: string) => {
  const c = page
    .getByTestId('discover-books-community')
    .locator(`[data-testid="discover-card"][data-name="${title}"]`)
    .first();
  await expect(c.getByTestId('discover-action')).toHaveText('Open', { timeout: DATA_WAIT });
  await c.scrollIntoViewIfNeeded();
  await c.getByTestId('discover-action').click();
});
