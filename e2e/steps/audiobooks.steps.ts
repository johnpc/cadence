import { createBdd } from 'playwright-bdd';
import { DATA_WAIT } from './timeouts';
import { expect, type Page } from '@playwright/test';
import { navigate } from './app-shell.steps';
import {
  bookPlayedFlags,
  bookSavedSeconds,
  login,
  savedPositionSeconds,
  setBookPlayed,
  setBookWanted,
} from './jellyfinApi';

const { Given, When, Then } = createBdd();
const USERNAME = process.env.TEST_USERNAME;
const PASSWORD = process.env.TEST_PASSWORD;

When('I open the Audiobooks tab', async ({ page }) => {
  // Navigate IN-APP via the "Books" nav entry (desktop sidebar / mobile tab) — no
  // page reload, so the session is never re-resolved and can't bounce to sign-in
  // (unlike a page.goto reload, which was the old flake source). navigate() clicks
  // and verifies the route settled, re-issuing on Ionic's dropped-click race.
  await navigate(page, 'Audiobooks');
  await expect(page).toHaveURL(/\/audiobooks$/, { timeout: DATA_WAIT });
  // Wait for the page's own container to mount before the scenario reads data — a
  // cold-miss→native fallback first scan can be slow over the tunnel.
  await expect(page.getByTestId('audiobooks').first()).toBeVisible({ timeout: DATA_WAIT });
});

Then('I see the audiobook library with books', async ({ page }) => {
  // Assert on RENDERED real Jellyfin data — the container plus at least one real
  // book row (not just the tab being visible). Works on either source: the plugin
  // fast path or the native scan produce the same book-row shape.
  await expect(page.getByTestId('audiobooks').first()).toBeVisible({ timeout: DATA_WAIT });
  const rows = page.getByTestId('audiobooks').getByTestId('book-row');
  await expect(rows.first()).toBeAttached({ timeout: DATA_WAIT });
  expect(await rows.count()).toBeGreaterThan(0);
});

When('I search the audiobooks for a book that exists', async ({ page }) => {
  // Take a word from the first book's title so the query is guaranteed to match
  // real library data (not a hardcoded guess).
  const firstRow = page.getByTestId('audiobooks').getByTestId('book-row').first();
  const title = (await firstRow.innerText()).trim();
  const term = title.split(/\s+/)[0] ?? title;
  const search = page.getByTestId('audiobook-search').locator('input');
  await search.fill(term);
});

Then('I see at least one matching book', async ({ page }) => {
  // No "no matches" notice, and at least one row still shown after filtering.
  await expect(page.getByTestId('audiobook-no-matches')).toHaveCount(0, { timeout: DATA_WAIT });
  const rows = page.getByTestId('audiobooks').getByTestId('book-row');
  await expect(rows.first()).toBeAttached({ timeout: DATA_WAIT });
});

When("I open the first book's detail page", async ({ page }) => {
  // Tap the first real book row's open button (the art button plays instead) and
  // wait for the detail route + its own container so the scenario reads real data.
  await page
    .getByTestId('audiobooks')
    .getByTestId('book-row')
    .first()
    .getByTestId('book-row-open')
    .click();
  await expect(page).toHaveURL(/\/audiobook\//, { timeout: DATA_WAIT });
  await expect(page.getByTestId('book-detail')).toBeVisible({ timeout: DATA_WAIT });
});

When("I open a multi-part book's detail page", async ({ page }) => {
  // The chapters scenario needs a book that HAS a part list. A single-file book
  // with no embedded chapter markers renders (correctly) no list, and whichever
  // book happens to sort first changes as the library grows — so pick by DATA:
  // a row whose real subtitle advertises "· N parts" (only multi-part books do).
  const multiPart = page
    .getByTestId('audiobooks')
    .getByTestId('book-row')
    .filter({ hasText: /\d+ parts/ });
  await expect(multiPart.first()).toBeAttached({ timeout: DATA_WAIT });
  await multiPart.first().getByTestId('book-row-open').click();
  await expect(page).toHaveURL(/\/audiobook\//, { timeout: DATA_WAIT });
  await expect(page.getByTestId('book-detail')).toBeVisible({ timeout: DATA_WAIT });
});

Then("I see the book's title and a details block", async ({ page }) => {
  // Real rendered data: a non-empty title, and the facts block (this multi-part
  // book always carries at least the Parts fact) with at least one labelled fact.
  const title = page.getByTestId('book-title');
  await expect(title).toBeVisible({ timeout: DATA_WAIT });
  expect((await title.innerText()).trim().length).toBeGreaterThan(0);
  await expect(page.getByTestId('book-facts')).toBeVisible({ timeout: DATA_WAIT });
  expect(await page.getByTestId('book-fact').count()).toBeGreaterThan(0);
});

When('I play the book from its detail page', async ({ page }) => {
  // The detail header's primary action starts the whole book (Play/Resume). Wait
  // for the now-playing bar so the full-player open step has something to expand.
  const play = page.getByTestId('book-play');
  await expect(play).toBeVisible({ timeout: DATA_WAIT });
  await play.click();
  await expect(page.getByTestId('now-playing-bar')).toBeAttached({ timeout: DATA_WAIT });
});

Then('I see the playback-speed control', async ({ page }) => {
  // Books get the speed pill between the ±30 s buttons; music gets the same pill
  // between its elapsed/total times.
  const player = page.getByTestId('full-player');
  await expect(player.getByTestId('full-player-speed')).toBeVisible({ timeout: DATA_WAIT });
});

When('I set the playback speed to {float}x', async ({ page }, speed: number) => {
  const player = page.getByTestId('full-player');
  await player.getByTestId('full-player-speed').click();
  await player
    .getByTestId('full-player-speed-option')
    .filter({ hasText: new RegExp(`^${String(speed).replace('.', '\\.')}×$`) })
    .click();
});

Then('the playback speed reads {string}', async ({ page }, label: string) => {
  const player = page.getByTestId('full-player');
  await expect(player.getByTestId('full-player-speed')).toHaveText(label, { timeout: DATA_WAIT });
  // Real effect, not just the label: the audio element plays at that rate.
  const rate = Number(label.replace('×', ''));
  await expect
    .poll(() => page.evaluate(() => document.querySelector('audio')?.playbackRate ?? -1), {
      timeout: DATA_WAIT,
    })
    .toBe(rate);
});

When('the book plays past its saved-position threshold', async ({ page }) => {
  // Resume ignores a position under 5s (barely started). Play well past that so a
  // real, resumable position gets saved. The position is persisted to the server
  // on the 10s progress tick AND on stop (a reload unmounts → stop-save), so once
  // the element is comfortably past the threshold there's a position to resume to.
  try {
    await page.waitForFunction(
      () => {
        const audio = document.querySelector('audio');
        return !!audio && !audio.paused && audio.currentTime > 12;
      },
      undefined,
      { timeout: DATA_WAIT },
    );
  } catch {
    // Say exactly where the media element got stuck instead of a bare timeout.
    throw new Error(`book never played past 12s — audio: ${await audioState(page)}`);
  }
  // The contract under test is "the place is persisted while playing": wait for
  // the SERVER to hold a resumable position (> the 5s barely-started floor), not
  // for a wall-clock tick that may land while the stream is still buffering.
  const bookId = await page.evaluate(
    () => document.querySelector('audio')?.src.match(/\/Audio\/([0-9a-f]+)\//)?.[1] ?? '',
  );
  expect(bookId).not.toBe('');
  const s = await login(USERNAME as string, PASSWORD as string);
  await expect
    .poll(async () => savedPositionSeconds(s, bookId), {
      timeout: DATA_WAIT,
      message: 'the server never received a resumable (>5s) position for the book',
    })
    .toBeGreaterThan(5);
});

/** Media-element state for failure messages (one line, no secrets). */
async function audioState(page: import('@playwright/test').Page): Promise<string> {
  return page.evaluate(() => {
    const a = document.querySelector('audio');
    if (!a) return 'no <audio> element';
    const buffered = a.buffered.length ? `${a.buffered.start(0)}-${a.buffered.end(0)}` : 'none';
    const q = Object.keys(localStorage).filter((k) => k.includes('queue') || k.includes('resume'));
    return `paused=${a.paused} t=${a.currentTime.toFixed(1)} ready=${a.readyState} net=${a.networkState} err=${a.error?.code ?? 'none'} buffered=${buffered} keys=${q.join(',')} src=${a.src.replace(/ApiKey=[^&]+/, 'ApiKey=…').slice(0, 140)}`;
  });
}

Then('the book resumes from where I left off', async ({ page }) => {
  // After a reload the queue is restored PAUSED (browsers block autoplay), so we
  // assert on the seeked position, not that it's playing. The resume hook reads
  // the LIVE server position and seeks there once metadata loads — so currentTime
  // lands well past the 5s "barely started" threshold, NOT back at 0 (the pre-fix
  // restart-from-the-beginning bug this scenario guards against).
  try {
    await page.waitForFunction(
      () => {
        const audio = document.querySelector('audio');
        return !!audio && audio.currentTime > 5;
      },
      undefined,
      { timeout: DATA_WAIT },
    );
  } catch {
    throw new Error(`book did not resume past 5s after reload — audio: ${await audioState(page)}`);
  }
});

Then("I see the book's chapter or part list", async ({ page }) => {
  // A book lists EITHER its parts (multi-file, always shown) OR embedded chapters
  // (single m4b with markers, behind a collapsed-by-default toggle). Expand the
  // chapters section first when it's present, then assert at least one row shows.
  const toggle = page.getByTestId('book-chapters-toggle');
  if (await toggle.count()) await toggle.first().click();
  const parts = page.getByTestId('book-part');
  const chapters = page.getByTestId('book-chapter');
  await expect
    .poll(async () => (await parts.count()) + (await chapters.count()), { timeout: DATA_WAIT })
    .toBeGreaterThan(0);
});

/** "a / b" (m:ss or h:mm:ss) → seconds of the total (b). */
function totalSeconds(text: string): number {
  const total = text.split('/')[1]?.split('·')[0]?.trim() ?? '';
  return total.split(':').reduce((acc, part) => acc * 60 + Number(part), 0);
}

Then("I see the current part's progress labelled with its part number", async ({ page }) => {
  // The fixture's parts are each titled with the book, so the chapter bar names
  // them by position ("Part 1 of 3") rather than repeating the title.
  // Scoped to the player: the book's detail header underneath has its own
  // `book-progress-label` ("3 parts · 3% · 7m left").
  const player = page.getByTestId('full-player');
  const label = player.getByTestId('chapter-progress-label');
  await expect(label).toHaveText(/^Part \d of \d$/, { timeout: DATA_WAIT });
  await expect(player.getByTestId('chapter-progress-time')).toHaveText(/^\d+:\d{2} \/ \d+:\d{2}$/);
});

Then(
  "I see the whole book's progress labelled as the book, longer than the part",
  async ({ page }) => {
    // The player's headline is the book's title; the bar underneath just says "Book".
    const title = (await page.getByTestId('book-title').innerText()).trim();
    const player = page.getByTestId('full-player');
    await expect(player.getByTestId('full-player-song-link')).toHaveText(title, {
      timeout: DATA_WAIT,
    });
    await expect(player.getByTestId('book-progress-label')).toHaveText('Book');
    const bookTime = player.getByTestId('book-progress-time');
    await expect(bookTime).toContainText('left');
    // Real data: the book's total is the sum of its parts, so it must clearly
    // exceed the single part's length (parts here are 3–4 minutes each).
    await expect
      .poll(
        async () => {
          const book = totalSeconds(await bookTime.innerText());
          const part = totalSeconds(await player.getByTestId('chapter-progress-time').innerText());
          return part > 0 && book >= part * 1.5;
        },
        { timeout: DATA_WAIT },
      )
      .toBe(true);
  },
);

const rowOf = (page: Page, title: string) =>
  page.getByTestId('audiobooks').getByTestId('book-row').filter({ hasText: title }).first();

// --- A–Z index ---------------------------------------------------------------

When('I jump to the letter {string} in the audiobook index', async ({ page }, letter: string) => {
  const rail = page.getByTestId('letter-rail');
  await expect(rail).toBeVisible({ timeout: DATA_WAIT });
  await rail.locator(`[data-letter="${letter}"]`).click();
});

Then(
  'the list is scrolled to the first book starting with {string}',
  async ({ page }, letter: string) => {
    // Real scroll, not just a class: the letter's divider sits in the upper half
    // of the viewport, and the list's FIRST book (Harbor Winds) has scrolled off
    // the top — so the jump moved the page, and to the right place.
    const height = page.viewportSize()?.height ?? 720;
    const divider = page.locator(`[data-letter-section="${letter}"] h3`);
    await expect
      .poll(async () => (await divider.boundingBox())?.y ?? Number.NaN, { timeout: DATA_WAIT })
      .toBeLessThan(height / 2);
    expect((await divider.boundingBox())?.y ?? -1).toBeGreaterThanOrEqual(0);
    const firstRow = page.getByTestId('audiobook-sections').getByTestId('book-row').first();
    const box = await firstRow.boundingBox();
    expect(box === null || box.y + box.height < 0).toBe(true);
  },
);

// --- Finished ------------------------------------------------------------------

Given('the book {string} is not marked finished', async ({ page: _page }, title: string) => {
  const s = await login(USERNAME as string, PASSWORD as string);
  await setBookPlayed(s, title, false);
});

When('I mark the book as finished', async ({ page }) => {
  const toggle = page.getByTestId('book-header').getByTestId('book-finished-toggle');
  await expect(toggle).toHaveAttribute('aria-pressed', 'false', { timeout: DATA_WAIT });
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'true', { timeout: DATA_WAIT });
});

When('I mark the book as unfinished', async ({ page }) => {
  const toggle = page.getByTestId('book-header').getByTestId('book-finished-toggle');
  await expect(toggle).toHaveAttribute('aria-pressed', 'true', { timeout: DATA_WAIT });
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'false', { timeout: DATA_WAIT });
});

Then("the book's page says it is finished", async ({ page }) => {
  // The label comes from the RE-FETCHED library (every part Played on the
  // server), not from the button's optimistic state.
  await expect(page.getByTestId('book-header').getByTestId('book-progress-label')).toContainText(
    'Finished',
    { timeout: DATA_WAIT },
  );
});

Then("the book's page no longer says it is finished", async ({ page }) => {
  await expect(
    page.getByTestId('book-header').getByTestId('book-progress-label'),
  ).not.toContainText('Finished', { timeout: DATA_WAIT });
});

Then(
  'the server has every part of {string} marked played',
  async ({ page: _page }, title: string) => {
    const s = await login(USERNAME as string, PASSWORD as string);
    await expect
      .poll(async () => (await bookPlayedFlags(s, title)).every(Boolean), { timeout: DATA_WAIT })
      .toBe(true);
  },
);

Then('the server has no part of {string} marked played', async ({ page: _page }, title: string) => {
  const s = await login(USERNAME as string, PASSWORD as string);
  await expect
    .poll(async () => (await bookPlayedFlags(s, title)).some(Boolean), { timeout: DATA_WAIT })
    .toBe(false);
});

Then('the row for {string} says {string}', async ({ page }, title: string, text: string) => {
  await expect(rowOf(page, title)).toContainText(text, { timeout: DATA_WAIT });
});

Then('{string} is not listed', async ({ page }, title: string) => {
  await expect(
    page.getByTestId('audiobooks').getByTestId('book-row').filter({ hasText: title }),
  ).toHaveCount(0, { timeout: DATA_WAIT });
});

When('I turn off the {string} filter', async ({ page }, label: string) => {
  const chip = page
    .getByRole('group', { name: 'Filter books' })
    .getByRole('button', { name: label });
  await expect(chip).toHaveAttribute('aria-pressed', 'true');
  await chip.click();
  await expect(chip).toHaveAttribute('aria-pressed', 'false');
});

// --- Want to read ----------------------------------------------------------------

Given(
  'the book {string} is not on the Want to read list',
  async ({ page: _page }, title: string) => {
    const s = await login(USERNAME as string, PASSWORD as string);
    await setBookWanted(s, title, false);
  },
);

/** Open a row's "…" sheet and pick an action by its label. Rows show state and
 * act only through this menu. */
async function rowMenuAction(page: Page, title: string, label: string): Promise<void> {
  await rowOf(page, title).getByTestId('book-row-more').click({ timeout: DATA_WAIT });
  const sheet = page.locator('ion-action-sheet');
  await expect(sheet).toBeVisible({ timeout: DATA_WAIT });
  await sheet.getByRole('button', { name: label }).click();
  await expect(sheet).toHaveCount(0, { timeout: DATA_WAIT });
}

When('I shortlist {string} for Want to read from the list', async ({ page }, title: string) => {
  await expect(rowOf(page, title).getByTestId('book-wanted-glyph')).toHaveCount(0, {
    timeout: DATA_WAIT,
  });
  await rowMenuAction(page, title, 'Add to Want to read');
  // The row now SHOWS the state: the bookmark glyph appears in its meta line.
  await expect(rowOf(page, title).getByTestId('book-wanted-glyph')).toBeVisible({
    timeout: DATA_WAIT,
  });
});

When('I remove {string} from Want to read from the list', async ({ page }, title: string) => {
  await rowMenuAction(page, title, 'Remove from Want to read');
});

// --- Clear progress ---------------------------------------------------------------

Given('the book {string} has never been started', async ({ page: _page }, title: string) => {
  // Un-marking played also zeroes the saved position.
  const s = await login(USERNAME as string, PASSWORD as string);
  await setBookPlayed(s, title, false);
});

When('I start {string} from its cover', async ({ page }, title: string) => {
  await rowOf(page, title).getByTestId('book-row-play').click({ timeout: DATA_WAIT });
});

const continueRow = (page: Page, title: string) =>
  page.getByTestId('audiobooks-highlights').getByTestId('book-row').filter({ hasText: title });

Then('{string} is under Continue listening', async ({ page }, title: string) => {
  await expect(continueRow(page, title)).toBeVisible({ timeout: DATA_WAIT });
});

Then('{string} is not under Continue listening', async ({ page }, title: string) => {
  await expect(rowOf(page, title)).toBeVisible({ timeout: DATA_WAIT }); // the library has loaded
  await expect(continueRow(page, title)).toHaveCount(0, { timeout: DATA_WAIT });
});

When('I resume playback of the loaded book', async ({ page }) => {
  // The hard case: a LIVE session, whose last position save must not undo the clear.
  await page.getByTestId('npbar-toggle').click();
  await page.waitForFunction(
    () => {
      const audio = document.querySelector('audio');
      return !!audio && !audio.paused && audio.currentTime > 5;
    },
    undefined,
    { timeout: DATA_WAIT },
  );
});

When('I clear the progress of {string}', async ({ page }, title: string) => {
  await rowMenuAction(page, title, 'Clear progress');
  const confirm = page.locator('ion-alert').filter({ hasText: 'Clear progress?' });
  await confirm.getByRole('button', { name: 'Clear', exact: true }).click();
});

Then('nothing is loaded in the player', async ({ page }) => {
  await expect(page.getByTestId('now-playing-bar')).toHaveCount(0, { timeout: DATA_WAIT });
});

Then('the server keeps no progress for {string}', async ({ page }, title: string) => {
  const s = await login(USERNAME as string, PASSWORD as string);
  const progress = async () => ({
    seconds: await bookSavedSeconds(s, title),
    played: (await bookPlayedFlags(s, title)).some(Boolean),
  });
  const none = { seconds: 0, played: false };
  await expect.poll(progress, { timeout: DATA_WAIT }).toEqual(none);
  // "Keeps": outlast the player's 10 s report tick, which is what used to win.
  await page.waitForTimeout(12_000);
  expect(await progress()).toEqual(none);
});

// --- More by author ----------------------------------------------------------------

Then(
  "the book's page lists more by its author, including {string}",
  async ({ page }, title: string) => {
    const shelf = page.getByTestId('more-by-author');
    await expect(shelf).toBeVisible({ timeout: DATA_WAIT });
    await expect(shelf.getByRole('heading', { level: 2 })).toContainText('More by');
    await expect(shelf.getByTestId('book-row').filter({ hasText: title })).toHaveCount(1);
  },
);
