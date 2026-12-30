import { createBdd } from 'playwright-bdd';
import { expect, type Page, type TestInfo } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { DATA_WAIT } from './timeouts';
import { ensureSignedIn, navigate } from './app-shell.steps';

const { Given, When, Then } = createBdd();

/**
 * A fake CadenceConfig plugin for Discover, at the network edge: the Discover
 * endpoints (trending, new releases, playlists, coverage), the Lidarr proxy and
 * the Deezer import all answer from fixtures below, shaped exactly as the shared
 * contract describes. Sign-in and the Jellyfin library stay REAL — the search
 * scenario's "Already on Cadence" comes from the hermetic server's own
 * "Lovelight Parade" artist (scripts/e2e-fixtures.sh), looked up by name.
 */
const ON = 'OnCadence';
const OFF = 'NotOnCadence';

const trending = {
  Artists: [
    {
      DeezerId: '101',
      Name: 'Lovelight Parade',
      Picture: null,
      Availability: ON,
      JellyfinArtistId: null,
    },
    {
      DeezerId: '102',
      Name: 'Ghost Choir',
      Picture: null,
      Availability: OFF,
      JellyfinArtistId: null,
    },
    {
      DeezerId: '103',
      Name: 'Neon Letters',
      Picture: null,
      Availability: 'BeingAdded',
      JellyfinArtistId: null,
    },
    {
      DeezerId: '104',
      Name: 'Velvet Static',
      Picture: null,
      Availability: OFF,
      JellyfinArtistId: null,
    },
  ],
  Albums: [
    {
      DeezerId: '201',
      Title: 'Saltwater',
      Artist: 'The Tidal Room',
      Cover: null,
      ReleaseDate: '2026-11-20',
      Availability: ON,
      JellyfinAlbumId: null,
      JellyfinArtistId: null,
    },
    {
      DeezerId: '202',
      Title: 'Haze',
      Artist: 'Ghost Choir',
      Cover: null,
      ReleaseDate: '2026-12-05',
      Availability: OFF,
      JellyfinAlbumId: null,
      JellyfinArtistId: null,
    },
  ],
};

const newReleases = {
  Albums: [
    {
      DeezerId: '301',
      Title: 'Orchard Songs II',
      Artist: 'Juniper Fields',
      Cover: null,
      ReleaseDate: '2026-12-10',
      Availability: OFF,
      JellyfinAlbumId: null,
      JellyfinArtistId: null,
    },
  ],
  FollowedArtists: 3,
};

const lateNight = {
  DeezerId: '9001',
  Title: 'Late Night Drive',
  Picture: null,
  TrackCount: 40,
  Creator: 'Deezer Editors',
  Following: false,
  JellyfinPlaylistId: null,
};
const charts = [
  lateNight,
  {
    DeezerId: '9002',
    Title: 'Morning Coffee',
    Picture: null,
    TrackCount: 25,
    Creator: 'Deezer Editors',
    Following: true,
    JellyfinPlaylistId: 'jf-coffee',
  },
];
const searchPlaylists = [
  {
    DeezerId: '9003',
    Title: 'Lovelight Favourites',
    Picture: null,
    TrackCount: 12,
    Creator: 'fan',
    Following: false,
    JellyfinPlaylistId: null,
  },
];
/** In no chart or search result: a cold deep link can learn it ONLY from the
 * by-id endpoint (GET /Playlists/{id}), never from a cached list. */
const rooftop = {
  DeezerId: '4321',
  Title: 'Rooftop Sessions',
  Picture: null,
  TrackCount: 12,
  Creator: 'Deezer Editors',
  Following: false,
  JellyfinPlaylistId: null,
};
const playlistsById = [...charts, ...searchPlaylists, rooftop];

const coverage = {
  DeezerId: '9001',
  Total: 40,
  OnCadence: 12,
  MissingArtists: ['Ghost Choir', 'Velvet Static'],
  Tracks: [
    {
      Title: 'Love in Stereo',
      Artist: 'Lovelight Parade',
      Album: 'Neon Letters',
      Availability: ON,
      ItemId: 'x1',
    },
    {
      Title: 'Fog Over the Harbour',
      Artist: 'Ghost Choir',
      Album: 'Haze',
      Availability: OFF,
      ItemId: null,
    },
    {
      Title: 'Undertow',
      Artist: 'The Tidal Room',
      Album: 'Saltwater',
      Availability: ON,
      ItemId: 'x2',
    },
    {
      Title: 'Tape Hiss Lullaby',
      Artist: 'Velvet Static',
      Album: null,
      Availability: OFF,
      ItemId: null,
    },
  ],
};

const lidarrSearch = [
  {
    foreignId: 'mb-lovelight',
    artist: { artistName: 'Lovelight Parade', foreignArtistId: 'mb-lovelight' },
  },
  { foreignId: 'mb-ghost', artist: { artistName: 'Ghost Choir', foreignArtistId: 'mb-ghost' } },
  { foreignId: 'mb-velvet', artist: { artistName: 'Velvet Static', foreignArtistId: 'mb-velvet' } },
];

/** Every artist the fake Lidarr was asked to add (POST /artist bodies). */
let lidarrAdds: { artistName?: string }[] = [];

export async function installDiscoverFakes(page: Page) {
  lidarrAdds = [];
  await page.route(
    (url) => url.pathname.endsWith('/Cadence/Config'),
    (route) =>
      route.fulfill({
        json: { LidarrProxy: true, DeezerImport: true, Discover: true, Storyteller: false },
      }),
  );
  await page.route(
    (url) => url.pathname.includes('/Cadence/Discover/'),
    (route) => {
      const url = new URL(route.request().url());
      const path = url.pathname.split('/Cadence/Discover')[1];
      if (path === '/Trending') return route.fulfill({ json: trending });
      if (path === '/NewReleases') return route.fulfill({ json: newReleases });
      if (path === '/Playlists') {
        const q = url.searchParams.get('q');
        return route.fulfill({ json: { Items: q ? searchPlaylists : charts } });
      }
      if (/^\/Playlists\/9001\/Coverage$/.test(path)) return route.fulfill({ json: coverage });
      if (/^\/Playlists\/4321\/Coverage$/.test(path)) {
        return route.fulfill({ json: { ...coverage, DeezerId: '4321', Total: 12, OnCadence: 2 } });
      }
      const byId = /^\/Playlists\/(\d+)$/.exec(path);
      if (byId) {
        const hit = playlistsById.find((p) => p.DeezerId === byId[1]);
        return hit ? route.fulfill({ json: hit }) : route.fulfill({ status: 404, json: {} });
      }
      if (/^\/Playlists\/\d+\/Coverage$/.test(path)) {
        return route.fulfill({
          json: {
            DeezerId: path.split('/')[2],
            Total: 12,
            OnCadence: 0,
            MissingArtists: [],
            Tracks: [],
          },
        });
      }
      return route.fulfill({ status: 404, json: {} });
    },
  );
  await page.route(
    (url) => url.pathname.includes('/Cadence/Lidarr/'),
    (route) => {
      const req = route.request();
      const path = new URL(req.url()).pathname.split('/Cadence/Lidarr')[1];
      if (req.method() === 'POST' && path === '/artist') {
        const body = req.postDataJSON() as { artistName?: string };
        lidarrAdds.push(body);
        return route.fulfill({ status: 201, json: { id: 77, ...body } });
      }
      if (req.method() === 'POST' && path === '/command')
        return route.fulfill({ status: 201, json: {} });
      if (path === '/search') {
        // Lidarr ranks by relevance: the artist whose name contains the term
        // first, then the looser matches it also returns.
        const term = (new URL(req.url()).searchParams.get('term') ?? '').toLowerCase();
        const hit = (name: string) => name.toLowerCase().includes(term);
        const ranked = [
          ...lidarrSearch.filter((r) => hit(r.artist.artistName)),
          ...lidarrSearch.filter((r) => !hit(r.artist.artistName)),
        ];
        return route.fulfill({ json: ranked });
      }
      if (path === '/artist') return route.fulfill({ json: [] });
      if (path === '/rootfolder') return route.fulfill({ json: [{ id: 1, path: '/music' }] });
      if (path === '/qualityprofile' || path === '/metadataprofile') {
        return route.fulfill({ json: [{ id: 1, name: 'Any' }] });
      }
      if (path === '/queue') return route.fulfill({ json: { records: [] } });
      return route.fulfill({ status: 404, json: {} });
    },
  );
  await page.route(
    (url) => url.pathname.endsWith('/Cadence/Deezer/Import'),
    (route) =>
      route.fulfill({
        json: {
          PlaylistId: 'jf-late-night',
          PlaylistName: 'Late Night Drive',
          AddedCount: 12,
          TotalCount: 40,
          MissingArtists: ['Ghost Choir', 'Velvet Static'],
        },
      }),
  );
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

/** The live Discover search box. A deep link that REDIRECTS into Discover
 * (`/requests?q=` → `/discover?q=`) leaves Ionic's router outlet holding a
 * duplicate of the page behind the live one. The stale page is taken out of the
 * accessibility tree (aria-hidden) before it is hidden from view, so target the
 * ACCESSIBLE input — `getByRole` skips aria-hidden subtrees — not merely the
 * CSS-visible one, which matched both pages on a slower machine. */
const searchInput = (page: Page) => page.getByTestId('discover-search').getByRole('searchbox');

/** The Discover card for a name (an artist's or album's, or a playlist's title). */
const card = (page: Page, name: string) =>
  page.locator(`[data-testid="discover-card"][data-name="${name}"]`);

Given('the server offers Discover', async ({ page }) => {
  await installDiscoverFakes(page);
});

When('I open the Discover tab', async ({ page }) => {
  await navigate(page, 'Discover');
  await expect(page.getByTestId('discover-search')).toBeVisible({ timeout: DATA_WAIT });
});

Then('I see the trending artists with their Cadence status', async ({ page, $testInfo }) => {
  const row = page.getByTestId('discover-trending-artists');
  await expect(row).toBeVisible({ timeout: DATA_WAIT });
  // Real rendered copy from the (faked) plugin: one card per availability.
  const expectCard = async (name: string, status: string, action: string | null) => {
    const c = card(page, name).first();
    await expect(c.getByTestId('discover-kicker')).toHaveText('Trending on Deezer');
    await expect(c.getByTestId('discover-status')).toHaveText(status);
    if (action) await expect(c.getByTestId('discover-action')).toHaveText(action);
    else await expect(c.getByTestId('discover-badge')).toBeVisible();
  };
  await expectCard('Lovelight Parade', 'Already on Cadence', 'Open');
  await expectCard('Ghost Choir', 'Not on Cadence yet', 'Add to Cadence');
  await expectCard('Neon Letters', 'Being added to Cadence', null);
  // The other sections are there too, each as a page section (h2).
  await expect(
    page.getByRole('heading', { level: 2, name: 'New from artists you like' }),
  ).toBeVisible();
  await expect(page.getByRole('heading', { level: 2, name: 'Playlists to follow' })).toBeVisible();
  await page.screenshot({ path: shot($testInfo, 'discover-tab'), fullPage: false });
});

Then('the Discover sections are laid out as grids under the search bar', async ({ page }) => {
  const row = page.getByTestId('discover-trending-artists');
  await expect(row).toBeVisible({ timeout: DATA_WAIT });
  expect(await row.evaluate((el) => getComputedStyle(el).display)).toBe('grid');
  const search = await page.getByTestId('discover-search').boundingBox();
  const first = await row.getByTestId('discover-card').first().boundingBox();
  expect(search && first && search.y < first.y).toBe(true);
  // Capped content width: the body never sprawls across a wide window.
  const width = await page
    .getByTestId('discover')
    .evaluate((el) => el.getBoundingClientRect().width);
  expect(width).toBeLessThanOrEqual(1100);
});

Then('the trending shelf scrolls sideways with every status fully readable', async ({ page }) => {
  const row = page.getByTestId('discover-trending-artists');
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
  for (const name of ['Lovelight Parade', 'Ghost Choir', 'Neon Letters']) {
    const c = card(page, name).first();
    await c.scrollIntoViewIfNeeded();
    const box = await c.boundingBox();
    expect(box && box.width <= viewport).toBe(true);
    // The status sentence is never clipped: its box holds all of its text.
    const clipped = await c
      .getByTestId('discover-status')
      .evaluate(
        (el) => el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1,
      );
    expect(clipped).toBe(false);
    // Big tap target on the action.
    const action = c.getByTestId('discover-action').or(c.getByTestId('discover-badge'));
    const abox = await action.first().boundingBox();
    expect(abox && abox.height >= 44).toBe(true);
  }
});

When('I add {string} to Cadence from its trending card', async ({ page }, name: string) => {
  const c = page.getByTestId('discover-trending-artists').locator(card(page, name));
  await expect(c).toBeVisible({ timeout: DATA_WAIT });
  await c.scrollIntoViewIfNeeded();
  await c.getByTestId('discover-action').click();
});

Then('a toast says {string}', async ({ page }, message: string) => {
  await expect(page.locator('ion-toast').filter({ hasText: message })).toBeVisible({
    timeout: DATA_WAIT,
  });
});

Then('the {string} card reads {string}', async ({ page }, name: string, status: string) => {
  const c = page.getByTestId('discover-trending-artists').locator(card(page, name));
  await expect(c.getByTestId('discover-status')).toHaveText(status, { timeout: DATA_WAIT });
  await expect(c.getByTestId('discover-badge')).toBeVisible();
});

Then('Lidarr was asked to add {string}', async ({ page: _page }, name: string) => {
  await expect(() => expect(lidarrAdds.map((a) => a.artistName)).toContain(name)).toPass({
    timeout: DATA_WAIT,
  });
});

const playlistCard = (page: Page, title: string) =>
  page.locator(`[data-testid="discover-card"][data-kind="playlist"][data-name="${title}"]`).first();

Then('the {string} playlist card reads {string}', async ({ page }, title: string, text: string) => {
  const c = playlistCard(page, title);
  await c.scrollIntoViewIfNeeded();
  await expect(
    c.getByTestId('discover-status').or(c.getByTestId('discover-kicker')).filter({
      hasText: text,
    }),
  ).toBeVisible({ timeout: DATA_WAIT });
});

When('I follow the {string} playlist', async ({ page }, title: string) => {
  const c = playlistCard(page, title);
  await expect(c.getByTestId('discover-action')).toHaveText('Follow and sync', {
    timeout: DATA_WAIT,
  });
  await c.getByTestId('discover-action').click();
});

When('I open the {string} playlist from Discover', async ({ page }, title: string) => {
  const c = playlistCard(page, title);
  await expect(c).toBeVisible({ timeout: DATA_WAIT });
  await c.scrollIntoViewIfNeeded();
  await expect(async () => {
    await c
      .getByTestId('discover-card-open')
      .click()
      .catch(() => undefined);
    await expect(page).toHaveURL(/\/discover\/playlist\/9001$/, { timeout: 3_000 });
  }).toPass({ timeout: DATA_WAIT });
  await expect(page.getByTestId('discover-playlist')).toBeVisible({ timeout: DATA_WAIT });
});

/** A cold deep link: a full page load straight onto the playlist's address, so
 * the page arrives with no router state and no cached Discover lists — the only
 * thing it knows is the id in the URL. (Signed in already; the reload's session
 * validate can bounce to sign-in under load, so re-authenticate in place.) */
When(
  'I open the Discover playlist link for {string} in a fresh tab',
  async ({ page }, id: string) => {
    await page.goto(`/discover/playlist/${id}`);
    await ensureSignedIn(page);
    await expect(page).toHaveURL(new RegExp(`/discover/playlist/${id}$`), { timeout: DATA_WAIT });
    await expect(page.getByTestId('discover-playlist')).toBeVisible({ timeout: DATA_WAIT });
  },
);

Then(
  'the playlist page is titled {string} by {string}',
  async ({ page }, title: string, creator: string) => {
    await expect(page.getByTestId('discover-playlist-title')).toHaveText(title, {
      timeout: DATA_WAIT,
    });
    await expect(page.getByTestId('discover-playlist').getByText(`by ${creator}`)).toBeVisible();
  },
);

Then(
  'the playlist page says {string} and {string}',
  async ({ page, $testInfo }, kicker: string, status: string) => {
    await expect(page.getByTestId('discover-playlist-kicker')).toHaveText(kicker);
    await expect(page.getByTestId('discover-playlist-status')).toContainText(status, {
      timeout: DATA_WAIT,
    });
    await expect(page.getByTestId('discover-playlist-action')).toHaveText('Follow and sync');
    await page.screenshot({ path: shot($testInfo, 'discover-playlist'), fullPage: false });
  },
);

Then('the songs are marked {string} or {string}', async ({ page }, on: string, later: string) => {
  const rows = page.getByTestId('discover-track');
  await expect(rows).toHaveCount(coverage.Tracks.length, { timeout: DATA_WAIT });
  for (const [i, t] of coverage.Tracks.entries()) {
    const row = rows.nth(i);
    await expect(row).toContainText(t.Title);
    await expect(row.getByTestId('discover-track-mark')).toHaveText(
      t.Availability === ON ? on : later,
    );
  }
});

Then(
  'the missing artists {string} and {string} can be added',
  async ({ page }, a: string, b: string) => {
    const group = page.getByTestId('discover-missing');
    await expect(group).toBeVisible({ timeout: DATA_WAIT });
    await expect(group.getByRole('heading', { level: 2 })).toHaveText('Missing artists');
    const rows = group.getByTestId('discover-missing-row');
    await expect(rows).toHaveCount(2);
    await expect(rows.nth(0)).toContainText(a);
    await expect(rows.nth(1)).toContainText(b);
    await expect(rows.nth(0).getByTestId('discover-missing-add')).toHaveText('Add to Cadence');
  },
);

Then("the playlist page fits the phone's width", async ({ page }) => {
  const viewport = page.viewportSize()?.width ?? 390;
  for (const part of [
    page.getByTestId('discover-playlist-title'),
    page.getByTestId('discover-playlist-status'),
    page.getByTestId('discover-playlist-action'),
    page.getByTestId('discover-track').first(),
    page.getByTestId('discover-track-mark').first(),
  ]) {
    await part.scrollIntoViewIfNeeded();
    const box = await part.boundingBox();
    expect(box && box.x >= 0 && box.x + box.width <= viewport + 1).toBe(true);
  }
  const clipped = await page
    .getByTestId('discover-playlist-status')
    .evaluate((el) => el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1);
  expect(clipped).toBe(false);
});

When('I search Discover for {string}', async ({ page }, term: string) => {
  await searchInput(page).fill(term);
  await expect(page.getByTestId('discover-results')).toBeVisible({ timeout: DATA_WAIT });
});

Then(
  'the artist results show {string} as {string}',
  async ({ page }, name: string, status: string) => {
    const c = page.getByTestId('discover-artist-results').locator(card(page, name));
    await expect(c.getByTestId('discover-kicker')).toHaveText('Artist', { timeout: DATA_WAIT });
    await expect(c.getByTestId('discover-status')).toHaveText(status, { timeout: DATA_WAIT });
  },
);

Then('the playlist results show {string}', async ({ page }, title: string) => {
  const c = page.getByTestId('discover-playlist-results').locator(playlistCard(page, title));
  await expect(c).toBeVisible({ timeout: DATA_WAIT });
  await expect(c.getByTestId('discover-kicker')).toHaveText('Deezer playlist · 12 songs');
});

Then('I see {string}', async ({ page }, text: string) => {
  // The Search tab's prompt: a line plus a CTA that together read the text.
  const prompt = page.getByTestId('search-discover-prompt');
  await expect(prompt).toBeVisible({ timeout: DATA_WAIT });
  const [line, cta] = text.split('? ');
  await expect(prompt).toContainText(`${line}?`);
  await expect(prompt.getByTestId('search-discover-cta')).toHaveText(cta);
});

When('I choose to add it on Discover', async ({ page }) => {
  await page.getByTestId('search-discover-cta').click();
});

When('I visit the old requests address for {string}', async ({ page }, q: string) => {
  await page.goto(`/requests?q=${encodeURIComponent(q)}`);
});

Then('I land on Discover searching for {string}', async ({ page }, q: string) => {
  // /requests is an alias route of Discover (not a redirect), so the address may stay as typed.
  await expect(page).toHaveURL(new RegExp(`/(requests|discover)\\?q=${encodeURIComponent(q)}$`), {
    timeout: DATA_WAIT,
  });
  await expect(searchInput(page)).toHaveValue(q, { timeout: DATA_WAIT });
  // The query was searched, not just shown: the results sections are up.
  await expect(page.getByTestId('discover-results')).toBeVisible({ timeout: DATA_WAIT });
});
