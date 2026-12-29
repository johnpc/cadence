import { createBdd, type DataTable } from 'playwright-bdd';
import { expect, type Page } from '@playwright/test';
import { DATA_WAIT } from './timeouts';
import { audiobookParts, login, logout } from './jellyfinApi';

const { Given, When, Then } = createBdd();
const USERNAME = process.env.TEST_USERNAME as string;
const PASSWORD = process.env.TEST_PASSWORD as string;

const rowOf = (page: Page, title: string) =>
  page.getByTestId('audiobooks').getByTestId('book-row').filter({ hasText: title }).first();
/** The book page on screen. Ionic keeps the page you navigated FROM mounted
 * (hidden) for Back, so a bare testid would match both pages. */
const shownDetail = (page: Page) => page.getByTestId('book-detail').locator('visible=true');
const sectionNamed = (page: Page, name: string) =>
  page.getByTestId('series-section').filter({
    has: page.getByTestId('series-section-name').filter({ hasText: name }),
  });

// --- plugin fake -------------------------------------------------------------

/** Fake the CadenceConfig plugin's book data at the network edge: `/Cadence/Config`
 * says the plugin serves book scores, and `/Cadence/Books/Scores` files the
 * named fixture books (every PART id) under one series in the given order. The
 * hermetic CI Jellyfin has no plugin, so this is the only way to prove the
 * server's series beats the title. */
Given(
  'the server files {string} and {string} under the series {string}',
  async ({ page }, first: string, second: string, series: string) => {
    const s = await login(USERNAME, PASSWORD);
    let scores: { ItemId: string; SeriesName: string; SeriesPosition: number }[];
    try {
      const [a, b] = await Promise.all([audiobookParts(s, first), audiobookParts(s, second)]);
      if (a.length === 0 || b.length === 0)
        throw new Error(`fixture books "${first}" / "${second}" not found`);
      scores = [
        ...a.map((p) => ({ ItemId: p.ItemId, SeriesName: series, SeriesPosition: 1 })),
        ...b.map((p) => ({ ItemId: p.ItemId, SeriesName: series, SeriesPosition: 2 })),
      ];
    } finally {
      await logout(s.token);
    }
    await page.route('**/Cadence/Config', (route) =>
      route.fulfill({ json: { BookScores: true, LidarrProxy: false, DeezerImport: false } }),
    );
    await page.route('**/Cadence/Books/Scores', (route) =>
      route.fulfill({ json: { UpdatedAt: new Date().toISOString(), Scores: scores } }),
    );
  },
);

// --- the By series view ------------------------------------------------------

When('I choose the {string} audiobook sort', async ({ page }, label: string) => {
  // IonSelect (interface="popover"): wait for any earlier popover to be gone,
  // pick the radio by its exact label inside the open one, wait for it to close
  // (see library-view.steps for why).
  const popover = page.locator('ion-popover');
  await expect(popover).toHaveCount(0, { timeout: DATA_WAIT });
  await page.getByTestId('audiobook-sort').click();
  await popover.getByRole('radio', { name: label, exact: true }).click();
  await expect(popover).toHaveCount(0, { timeout: DATA_WAIT });
});

Then(
  'the series section {string} lists in reading order:',
  async ({ page, $testInfo }, name: string, table: DataTable) => {
    // Rendered real data: the headlined section exists, and its rows carry the
    // expected position badges and short titles in exactly this order.
    const section = sectionNamed(page, name);
    await expect(section).toHaveCount(1, { timeout: DATA_WAIT });
    const rows = section.getByTestId('book-row');
    const expected = table.raw();
    await expect(rows).toHaveCount(expected.length, { timeout: DATA_WAIT });
    for (const [i, [position, title]] of expected.entries()) {
      await expect(rows.nth(i).getByTestId('book-position')).toHaveText(position);
      await expect(rows.nth(i).locator('.track-row__title')).toContainText(title);
      // The series text is folded into the heading, not repeated on every row.
      await expect(rows.nth(i).locator('.track-row__title')).not.toContainText(`(${name}`);
    }
    await section.scrollIntoViewIfNeeded();
    const width = page.viewportSize()?.width ?? 0;
    await page.screenshot({
      path: $testInfo.outputPath(
        `series-list-${name.toLowerCase().replace(/\W+/g, '-')}-${width}.png`,
      ),
    });
  },
);

Then(
  'the series section {string} is labelled {string}',
  async ({ page }, name: string, label: string) => {
    await expect(sectionNamed(page, name).getByTestId('series-section-count')).toHaveText(label, {
      timeout: DATA_WAIT,
    });
  },
);

Then('{string} is listed as a standalone book', async ({ page }, title: string) => {
  const standalone = page.getByTestId('series-standalone');
  await expect(standalone.getByTestId('book-row').filter({ hasText: title })).toHaveCount(1, {
    timeout: DATA_WAIT,
  });
  // A standalone book has no position badge anywhere in its section.
  await expect(standalone.getByTestId('book-position')).toHaveCount(0);
});

Then('the A–Z index is not shown', async ({ page }) => {
  await expect(page.getByTestId('letter-rail')).toHaveCount(0);
});

When('I open the book row {string}', async ({ page }, shortTitle: string) => {
  // Works in any list view: the row carries the title (full in A–Z, short under a
  // series heading); the page heading is the SHORT title once a series resolves.
  await rowOf(page, shortTitle).getByTestId('book-row-open').click({ timeout: DATA_WAIT });
  await expect(shownDetail(page)).toBeVisible({ timeout: DATA_WAIT });
  await expect(shownDetail(page).getByTestId('book-title')).toHaveText(shortTitle, {
    timeout: DATA_WAIT,
  });
});

// --- the book page -----------------------------------------------------------

Then("the book's page says it is {string}", async ({ page }, text: string) => {
  await expect(shownDetail(page).getByTestId('book-series-line')).toHaveText(text, {
    timeout: DATA_WAIT,
  });
});

Then('the next in series is {string}', async ({ page, $testInfo }, title: string) => {
  const section = shownDetail(page).getByTestId('next-in-series');
  await expect(section.getByRole('heading', { level: 2 })).toHaveText('Next in series', {
    timeout: DATA_WAIT,
  });
  // Exactly one next book, and it's this one (a real row with cover + title).
  await expect(section.getByTestId('book-row')).toHaveCount(1);
  await expect(section.getByTestId('book-row')).toContainText(title);
  await section.scrollIntoViewIfNeeded();
  const width = page.viewportSize()?.width ?? 0;
  await page.screenshot({
    path: $testInfo.outputPath(
      `series-next-${title.toLowerCase().replace(/\W+/g, '-')}-${width}.png`,
    ),
    fullPage: true,
  });
});

When('I open the next in series', async ({ page }) => {
  await shownDetail(page).getByTestId('next-in-series').getByTestId('book-row-open').click();
});

Then('the open book is {string}', async ({ page }, title: string) => {
  // Both pages are on screen while the forward transition animates; wait for the
  // new title to show, then for the old page to be hidden, then read the one page.
  await expect(page.getByTestId('book-title').filter({ hasText: title })).toBeVisible({
    timeout: DATA_WAIT,
  });
  await expect(shownDetail(page)).toHaveCount(1, { timeout: DATA_WAIT });
  await expect(shownDetail(page).getByTestId('book-title')).toHaveText(title);
});

Then(
  "the book's page points back to {string} as the previous in series",
  async ({ page }, title: string) => {
    const prev = shownDetail(page).getByTestId('previous-in-series');
    await expect(prev).toContainText('Previous in series', { timeout: DATA_WAIT });
    await expect(prev.getByRole('button')).toHaveText(title);
  },
);

When('I follow the series line', async ({ page }) => {
  // The `?series=` URL it pushes is consumed as soon as the tab has settled, so
  // the landing is asserted by what is on screen (next step), not by the URL.
  await shownDetail(page).getByTestId('book-series-line').click();
  await expect(page).toHaveURL(/\/audiobooks(\?series=.*)?$/, { timeout: DATA_WAIT });
});

Then(
  'the Books tab shows the series section {string} in view, clear of the top bar',
  async ({ page, $testInfo }, name: string) => {
    // The list switched to By series and that series' heading is actually on
    // screen — in the viewport AND below the floating page bar (a heading that
    // scrolled under the bar is "in viewport" yet unreadable), proven by what the
    // browser finds at the heading's own centre.
    const section = sectionNamed(page, name);
    await expect(section).toHaveCount(1, { timeout: DATA_WAIT });
    const heading = section.getByTestId('series-section-name');
    await expect(heading).toBeInViewport({ timeout: DATA_WAIT });
    await expect
      .poll(
        async () => {
          const box = await heading.boundingBox();
          if (!box) return 'no box';
          return page.evaluate(
            ([x, y]) =>
              document
                .elementFromPoint(x, y)
                ?.closest('[data-testid="series-section-name"]')
                ?.textContent?.trim() ?? 'covered',
            [box.x + box.width / 2, box.y + box.height / 2],
          );
        },
        { timeout: DATA_WAIT },
      )
      .toBe(name);
    // Belt and braces: the heading's top sits below the visible page bar (Ionic
    // keeps hidden pages' bars in the DOM, so only a visible one counts).
    const bar = await page.getByTestId('page-bar').locator('visible=true').first().boundingBox();
    const box = await heading.boundingBox();
    expect(box).not.toBeNull();
    if (bar && box) expect(box.y).toBeGreaterThanOrEqual(bar.y + bar.height);
    await expect(page.getByTestId('letter-rail')).toHaveCount(0);
    await page.screenshot({ path: $testInfo.outputPath('series-landed-from-book-page.png') });
  },
);

Then('the Books tab URL no longer names a series', async ({ page }) => {
  // The jump is consumed once: coming back to the tab later must not re-scroll.
  await expect(page).toHaveURL(/\/audiobooks$/, { timeout: DATA_WAIT });
});

Then("the book's page has no series line and no next in series", async ({ page }) => {
  const detail = shownDetail(page);
  await expect(detail).toBeVisible({ timeout: DATA_WAIT });
  // Positive proof the page rendered its data (the meta line is there) before
  // the negative assertions, so "nothing there" can't mean "nothing loaded yet".
  await expect(detail.getByTestId('book-progress-label')).toBeVisible({ timeout: DATA_WAIT });
  await expect(detail.getByTestId('book-series-line')).toHaveCount(0);
  await expect(detail.getByTestId('next-in-series')).toHaveCount(0);
});
