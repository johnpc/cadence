import { createBdd } from 'playwright-bdd';
import { expect, type Page } from '@playwright/test';
import { DATA_WAIT } from './timeouts';

const { Given, When, Then } = createBdd();

/**
 * The hermetic CI Jellyfin has no CadenceConfig plugin, so the bookmarks backend
 * is faked at the network edge (like ratings and the Storyteller bridge):
 * /Cadence/Config advertises BookBookmarks, and an in-memory list behind
 * /Cadence/Books/{itemId}/Bookmarks answers GET/POST/PATCH/DELETE the way the
 * plugin does — so every assertion is on what the app RENDERED after a real
 * round trip through its own fetchers, cache and optimistic updates.
 */
interface FakeBookmark {
  Id: string;
  ItemId: string;
  PartId: string;
  PositionSeconds: number;
  GlobalSeconds: number;
  Chapter: string | null;
  Note: string | null;
  CreatedAt: string;
}
let fakeBookmarks: FakeBookmark[] = [];
let nextId = 1;

const audio = (page: Page) =>
  page.evaluate(() => {
    const a = document.querySelector('audio');
    return a ? { paused: a.paused, t: a.currentTime, src: a.src } : null;
  });

/** The bookmark rows on the book's page. */
const rows = (page: Page) => page.getByTestId('book-bookmarks').getByTestId('bookmark-row');
const rowAt = (page: Page, time: string) =>
  rows(page).filter({
    has: page.getByTestId('bookmark-row-time').getByText(time, { exact: true }),
  });

Given('the server stores bookmarks', async ({ page }) => {
  fakeBookmarks = [];
  nextId = 1;
  await page.route('**/Cadence/Config', (route) =>
    route.fulfill({ json: { BookBookmarks: true, LidarrProxy: false, DeezerImport: false } }),
  );
  await page.route(/\/Cadence\/Books\/[^/]+\/Bookmarks(\/[^/?]+)?(\?.*)?$/, (route) => {
    const req = route.request();
    const path = new URL(req.url()).pathname;
    const [, itemId, , bookmarkId] =
      /\/Cadence\/Books\/([^/]+)\/Bookmarks(\/([^/]+))?$/.exec(path) ?? [];
    const item = decodeURIComponent(itemId ?? '');
    const id = decodeURIComponent(bookmarkId ?? '');
    switch (req.method()) {
      case 'GET':
        return route.fulfill({ json: { Bookmarks: listFor(item) } });
      case 'POST':
        return fulfillPost(route, item, req.postDataJSON() as Partial<FakeBookmark>);
      case 'PATCH':
        return fulfillPatch(route, item, id, (req.postDataJSON() as { Note?: string }).Note);
      case 'DELETE':
        fakeBookmarks = fakeBookmarks.filter((b) => !(b.Id === id && b.ItemId === item));
        return route.fulfill({ status: 204 });
      default:
        return route.fulfill({ status: 405 });
    }
  });
});

type Route = Parameters<Parameters<Page['route']>[1]>[0];

const listFor = (item: string) =>
  fakeBookmarks.filter((b) => b.ItemId === item).sort((a, b) => a.GlobalSeconds - b.GlobalSeconds);

function fulfillPost(route: Route, item: string, body: Partial<FakeBookmark>) {
  if (!body.PartId || (body.PositionSeconds ?? -1) < 0 || (body.GlobalSeconds ?? -1) < 0)
    return route.fulfill({ status: 400, body: 'bad bookmark' });
  const saved: FakeBookmark = {
    Id: `bm${nextId++}`,
    ItemId: item,
    PartId: body.PartId,
    PositionSeconds: body.PositionSeconds ?? 0,
    GlobalSeconds: body.GlobalSeconds ?? 0,
    Chapter: body.Chapter ?? null,
    Note: body.Note ?? null,
    CreatedAt: new Date().toISOString(),
  };
  fakeBookmarks.push(saved);
  return route.fulfill({ status: 201, json: saved });
}

function fulfillPatch(route: Route, item: string, id: string, note: string | undefined) {
  const found = fakeBookmarks.find((b) => b.Id === id && b.ItemId === item);
  if (!found) return route.fulfill({ status: 404 });
  found.Note = (note ?? '').trim() || null;
  return route.fulfill({ json: found });
}

Given('the app is loaded as a phone', async ({ page }) => {
  // The whole scenario runs — and records — at a phone size, so the demo clip
  // shows what a listener sees (tab bar, mini-player, sheets) and the Bookmarks
  // section's layout is proven at 390 px throughout, not in one resized shot.
  await page.setViewportSize({ width: 390, height: 844 });
});

/** Wait for every toast to leave, so a screenshot shows the page, not a toast. */
const toastsGone = (page: Page) =>
  expect(page.locator('ion-toast[is-open]')).toHaveCount(0, { timeout: DATA_WAIT });

When('I pause the book at {int} seconds into its first part', async ({ page }, seconds: number) => {
  // Real playback first (the engine has loaded the part), then pause and place
  // the playhead: the engine follows the element's own seek, so the player and
  // the bookmark read the same position, and it no longer drifts.
  await page.waitForFunction(
    () => {
      const a = document.querySelector('audio');
      return !!a && !a.paused && a.currentTime > 1;
    },
    undefined,
    { timeout: DATA_WAIT },
  );
  // The mini-player's play/pause is `now-playing-toggle` on a phone and the
  // desktop transport's `npbar-toggle` at this viewport: tap whichever shows.
  await page
    .locator('[data-testid="npbar-toggle"]:visible, [data-testid="now-playing-toggle"]:visible')
    .first()
    .click();
  await expect.poll(async () => (await audio(page))?.paused, { timeout: DATA_WAIT }).toBe(true);
  await page.evaluate((s) => {
    const a = document.querySelector('audio');
    if (a) a.currentTime = s;
  }, seconds);
  await expect
    .poll(async () => Math.round((await audio(page))?.t ?? -1), { timeout: DATA_WAIT })
    .toBe(seconds);
});

When('I bookmark the moment from the player', async ({ page, $testInfo }) => {
  const button = page.getByTestId('full-player').getByTestId('bookmark-now');
  await expect(button).toBeVisible({ timeout: DATA_WAIT });
  await page.screenshot({ path: $testInfo.outputPath('bookmark-player-button.png') });
  await button.click();
});

When("I bookmark the moment from the book's page", async ({ page }) => {
  const before = fakeBookmarks.length;
  await page.getByTestId('book-header').getByTestId('book-bookmark-here').click();
  await expect(() => expect(fakeBookmarks.length).toBe(before + 1)).toPass({ timeout: DATA_WAIT });
});

Then(
  'a toast says {string} and offers to add a note',
  async ({ page, $testInfo }, message: string) => {
    const toast = page.locator('ion-toast').filter({ hasText: message });
    await expect(toast).toBeVisible({ timeout: DATA_WAIT });
    await expect(toast.getByRole('button', { name: 'Add note' })).toBeVisible();
    await page.screenshot({ path: $testInfo.outputPath('bookmark-toast.png') });
  },
);

When('I add the note {string} from the toast', async ({ page, $testInfo }, note: string) => {
  await page.locator('ion-toast').getByRole('button', { name: 'Add note' }).click();
  const editor = page.getByTestId('bookmark-note-editor');
  await expect(editor).toBeVisible({ timeout: DATA_WAIT });
  await expect(page.getByTestId('bookmark-note-where')).toHaveText('0:42 · Part 1 of 3');
  await page.getByTestId('bookmark-note-text').fill(note);
  await page.screenshot({ path: $testInfo.outputPath('bookmark-note-editor.png') });
  await page.getByTestId('bookmark-note-save').click();
  await expect(editor).toBeHidden({ timeout: DATA_WAIT });
});

Then(
  'the server holds a bookmark at 0:42 with the note {string}',
  async ({ page }, note: string) => {
    const a = await audio(page);
    const partId = a?.src.match(/\/Audio\/([0-9a-f]+)\//)?.[1] ?? '';
    expect(partId).not.toBe('');
    await expect(() => {
      const found = fakeBookmarks.find((b) => Math.round(b.GlobalSeconds) === 42);
      expect(found?.PartId).toBe(partId);
      expect(Math.round(found?.PositionSeconds ?? -1)).toBe(42);
      expect(found?.Chapter).toBe('Part 1 of 3');
      expect(found?.Note).toBe(note);
    }).toPass({ timeout: DATA_WAIT });
  },
);

Then('the server holds no bookmark at 0:42', async () => {
  await expect(() =>
    expect(fakeBookmarks.some((b) => Math.round(b.GlobalSeconds) === 42)).toBe(false),
  ).toPass({ timeout: DATA_WAIT });
});

Then(
  "the book's page lists one bookmark: {string} in {string} noted {string}",
  async ({ page, $testInfo }, time: string, chapter: string, note: string) => {
    await expect(page.getByTestId('book-detail')).toBeVisible({ timeout: DATA_WAIT });
    await expect(rows(page)).toHaveCount(1, { timeout: DATA_WAIT });
    const row = rows(page).first();
    await expect(row.getByTestId('bookmark-row-time')).toHaveText(time);
    await expect(row).toContainText(chapter);
    if (note) await expect(row.getByTestId('bookmark-row-note')).toHaveText(note);
    else await expect(row).toContainText('No note');
    await row.scrollIntoViewIfNeeded();
    await toastsGone(page);
    await page.screenshot({ path: $testInfo.outputPath('bookmark-list.png') });
  },
);

Then("the book's page lists the bookmarks {string}", async ({ page }, times: string) => {
  // Listening order, by the rendered times — e.g. "0:05, 0:42".
  await expect(page.getByTestId('book-detail')).toBeVisible({ timeout: DATA_WAIT });
  await expect(rows(page).locator('[data-testid="bookmark-row-time"]')).toHaveText(
    times.split(',').map((t) => t.trim()),
    { timeout: DATA_WAIT },
  );
});

Then("the book's header counts {string}", async ({ page }, count: string) => {
  await expect(page.getByTestId('book-progress-label')).toContainText(count, {
    timeout: DATA_WAIT,
  });
});

Then("the bookmark row fits the phone's width", async ({ page, $testInfo }) => {
  const row = rows(page).first();
  await expect(row).toBeVisible({ timeout: DATA_WAIT });
  await row.scrollIntoViewIfNeeded();
  const width = page.viewportSize()?.width ?? 390;
  // The time, the note and the row menu all inside the viewport — nothing
  // pushed off the edge by a long note.
  for (const part of [
    row.getByTestId('bookmark-row-time'),
    row.getByTestId('bookmark-row-note'),
    row.getByTestId('bookmark-row-more'),
  ]) {
    const box = await part.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(width);
  }
  await toastsGone(page);
  await page.screenshot({ path: $testInfo.outputPath('bookmark-list-phone.png') });
});

When('I move the paused book to {int} seconds', async ({ page }, seconds: number) => {
  await page.evaluate((s) => {
    const a = document.querySelector('audio');
    if (a) a.currentTime = s;
  }, seconds);
  await expect
    .poll(async () => Math.round((await audio(page))?.t ?? -1), { timeout: DATA_WAIT })
    .toBe(seconds);
});

When('I tap the bookmark at {string}', async ({ page }, time: string) => {
  await rowAt(page, time).getByTestId('bookmark-row-jump').click();
});

Then('the player sits within {int} seconds of 0:42', async ({ page }, tolerance: number) => {
  // The engine's seek lands on the element: assert the playhead, not a label.
  await expect
    .poll(async () => Math.abs(((await audio(page))?.t ?? -999) - 42), { timeout: DATA_WAIT })
    .toBeLessThanOrEqual(tolerance);
});

When('I copy the bookmarks as text', async ({ page }) => {
  await page.evaluate(() => {
    const w = window as unknown as { __copied?: string };
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: async (t: string) => void (w.__copied = t) },
      configurable: true,
    });
  });
  await page.getByTestId('bookmarks-more').click();
  await page
    .locator('ion-action-sheet')
    .getByRole('button', { name: 'Copy bookmarks as text' })
    .click();
  await expect(page.locator('ion-toast').filter({ hasText: 'Bookmarks copied' })).toBeVisible({
    timeout: DATA_WAIT,
  });
});

Then(
  'the copied text is {string} then {string}',
  async ({ page }, header: string, line: string) => {
    const text = await page.evaluate(
      () => (window as unknown as { __copied?: string }).__copied ?? '',
    );
    expect(text).toBe(`${header}\n${line}`);
  },
);

When('I delete the bookmark at {string}', async ({ page }, time: string) => {
  await rowAt(page, time).getByTestId('bookmark-row-more').click();
  await page.locator('ion-action-sheet').getByRole('button', { name: 'Delete bookmark' }).click();
  // Pick OUR alert by header: Ionic keeps earlier alerts (e.g. "New playlist")
  // in the DOM, hidden, so a bare ion-alert locator is ambiguous.
  const alert = page.locator('ion-alert[header="Delete bookmark?"]');
  await expect(alert).toBeVisible({ timeout: DATA_WAIT });
  await alert.getByRole('button', { name: 'Delete' }).click();
  await expect(alert).toBeHidden({ timeout: DATA_WAIT });
});

Then('the player offers no bookmark button', async ({ page }) => {
  const player = page.getByTestId('full-player');
  await expect(player.getByTestId('audiobook-seek')).toBeVisible({ timeout: DATA_WAIT });
  await expect(player.getByTestId('bookmark-now')).toHaveCount(0);
});

Then("the book's page has no bookmark button and no bookmarks section", async ({ page }) => {
  await expect(page.getByTestId('book-header')).toBeVisible({ timeout: DATA_WAIT });
  await expect(page.getByTestId('book-bookmark-here')).toHaveCount(0);
  await expect(page.getByTestId('book-bookmarks')).toHaveCount(0);
});
