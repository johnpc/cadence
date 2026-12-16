import { createBdd } from 'playwright-bdd';
import { DATA_WAIT } from './timeouts';
import { expect } from '@playwright/test';
import { navigate, searchUntilResults } from './app-shell.steps';

const { When, Then } = createBdd();

When(
  'I set the {word} playback speed to {string} in settings',
  async ({ page }, kind: string, rate: string) => {
    // Settings has one preset row per media kind (music / audiobook): each
    // keeps its own speed, so the step names which one it is changing.
    await page.goto('/settings');
    const opt = page.getByTestId(`speed-${kind}-${rate}`);
    await expect(opt).toBeVisible({ timeout: DATA_WAIT });
    await opt.click();
    await expect(opt).toHaveAttribute('aria-pressed', 'true');
  },
);

When('I close the full player', async ({ page }) => {
  const player = page.getByTestId('full-player');
  await player.getByRole('button', { name: 'Close player' }).click();
  await expect(player).toBeHidden({ timeout: DATA_WAIT });
});

Then('the audio plays at {float}x speed', async ({ page }, rate: number) => {
  // The one long-lived <audio> element reflects the chosen rate (persisted +
  // re-applied on track change).
  await expect
    .poll(() => page.evaluate(() => document.querySelector('audio')?.playbackRate), {
      timeout: DATA_WAIT,
    })
    .toBe(rate);
});

When('I arm a 30 minute sleep timer in settings', async ({ page }) => {
  // The timer lives on the Settings screen; arm it, then return to Home so the
  // mini-player is on screen to open. Player state is app-level, so it persists.
  await page.goto('/settings');
  const opt = page.getByTestId('sleep-30');
  await expect(opt).toBeVisible({ timeout: DATA_WAIT });
  await opt.click();
  await expect(opt).toHaveAttribute('aria-pressed', 'true');
  await navigate(page, 'Home');
});

Then('I see the sleep timer indicator', async ({ page }) => {
  await expect(page.getByTestId('sleep-indicator')).toBeVisible({ timeout: DATA_WAIT });
  await expect(page.getByTestId('sleep-indicator')).toHaveText(/Sleep in 30 min/);
});

When('I cancel the sleep timer from the player', async ({ page }) => {
  await page.getByTestId('sleep-cancel').click();
});

Then('the sleep timer indicator is gone', async ({ page }) => {
  await expect(page.getByTestId('sleep-indicator')).toHaveCount(0, { timeout: DATA_WAIT });
});

When('I tap a track from search', async ({ page }) => {
  // Home is now recommendation shelves (no flat track list), so drive playback
  // from Search, which lists individual tracks. searchUntilResults re-fires the
  // query if a transient hiccup means no results land in time.
  await navigate(page, 'Search');
  await searchUntilResults(page, 'love', 'search-results');
  const row = page.getByTestId('search-results').getByTestId('track-row-play').first();
  await row.click();
  // Confirm playback actually STARTED before returning — otherwise downstream
  // steps (open full player, repeat/shuffle keys) race an empty queue and time
  // out on the now-playing bar. The bar renders as soon as the queue has a
  // current track (pure state, independent of audio decoding).
  await expect(page.getByTestId('now-playing-bar')).toBeAttached({ timeout: DATA_WAIT });
});

Then('the Now-Playing bar shows a track', async ({ page }) => {
  // Assert attachment, not viewport visibility: on nested routes (e.g. /liked)
  // Ionic keeps the tab-slot mini-player attached but flags it "not visible".
  await expect(page.getByTestId('now-playing-bar')).toBeAttached({ timeout: DATA_WAIT });
  // Wait for the title TEXT to populate (data budget) — the bar can attach a
  // tick before current.Name lands; a no-timeout not.toBeEmpty() races that.
  await expect(page.getByTestId('now-playing-title')).toHaveText(/\S/, { timeout: DATA_WAIT });
});

Then('the audio element is loaded with a Jellyfin stream', async ({ page }) => {
  // The one long-lived <audio> gets a Jellyfin universal-stream src on play.
  await page.waitForFunction(() => {
    const audio = document.querySelector('audio');
    return !!audio?.src && audio.src.includes('/Audio/') && audio.src.includes('/universal');
  });
  // And the server must ACCEPT that URL. The src string alone looked fine while
  // Jellyfin 12 was 401-ing every stream (legacy `api_key=` query param) — so
  // every song errored in the app with a green CI. Fetch the first bytes from
  // Node (the token rides in the URL; no CORS) and require a 2xx.
  const src = await page.evaluate(() => document.querySelector('audio')?.src ?? '');
  const res = await page.request.get(src, { headers: { Range: 'bytes=0-1023' } });
  expect(res.status(), `stream URL rejected: HTTP ${res.status()}`).toBeLessThan(300);
});

When('I open the full player', async ({ page }) => {
  // Ensure the mini-player is actually on screen before tapping it to expand —
  // clicking before it mounts was a source of timeouts on now-playing-open.
  const open = page.getByTestId('now-playing-open');
  await expect(open).toBeVisible({ timeout: DATA_WAIT });
  await open.click();
  await expect(page.getByTestId('full-player')).toBeVisible();
  // Let the modal's enter animation finish so its backdrop stops intercepting.
  await page.waitForTimeout(600);
});

When('I tap next', async ({ page }) => {
  // force: the modal's subtle idle transitions can leave Playwright's stability
  // check unsatisfied even though the control is visible + enabled.
  await page.getByTestId('full-player-next').click({ force: true });
});

When('I let the current track play a little', async ({ page }) => {
  // Advance real playback a few seconds so the element has a non-zero position —
  // the setup for the "next track starts at the end" regression (a stale
  // currentTime leaking onto the next, shorter track).
  await page.waitForFunction(
    () => {
      const audio = document.querySelector('audio');
      return !!audio && !audio.paused && audio.currentTime > 3;
    },
    undefined,
    { timeout: DATA_WAIT },
  );
});

Then('the next track plays from the beginning', async ({ page }) => {
  // After advancing, the new track must start near 0 — not inherit the previous
  // track's position (which would fire `ended` immediately and skip it).
  await page.waitForFunction(
    () => {
      const audio = document.querySelector('audio');
      // A fresh track: playing (or about to), position reset toward the start.
      return !!audio && !audio.ended && audio.currentTime < 3;
    },
    undefined,
    { timeout: DATA_WAIT },
  );
});

Then('the track is actually playing', async ({ page }) => {
  // Assert on REAL decoded audio advancing — not just UI state.
  await page.waitForFunction(
    () => {
      const audio = document.querySelector('audio');
      return !!audio && !audio.paused && audio.currentTime > 0;
    },
    undefined,
    { timeout: DATA_WAIT },
  );
});

When('an audio interruption pauses playback', async ({ page }) => {
  // Reproduce what an OS interruption (a phone call) does to the WKWebView: it
  // pauses the <audio> at the session level. Pausing the element fires the same
  // 'pause' event iOS delivers — flipping isPlaying to false — WITHOUT the user
  // ever choosing to stop, so play-intent must stay set.
  await page.evaluate(() => document.querySelector('audio')?.pause());
  await expect(page.getByTestId('now-playing-toggle')).toHaveAttribute('aria-label', 'Play', {
    timeout: DATA_WAIT,
  });
});

When('the interruption ends', async ({ page }) => {
  // The native layer (AppDelegate) dispatches this exact event on the window when
  // an interruption ends; fire it to drive the real resume path.
  await page.evaluate(() => window.dispatchEvent(new Event('cadence:audiointerruptionended')));
});

When('I press the spacebar', async ({ page }) => {
  // Click empty page chrome first so focus isn't in the search input.
  await page.locator('body').click({ position: { x: 5, y: 5 } });
  await page.keyboard.press('Space');
});

Then('playback is paused', async ({ page }) => {
  // The mini-player toggle flips to the Play icon (aria-label) when paused.
  await expect(page.getByTestId('now-playing-toggle')).toHaveAttribute('aria-label', 'Play', {
    timeout: DATA_WAIT,
  });
});

When('I press the {string} key', async ({ page }, key: string) => {
  // Click empty chrome first so focus isn't in a text field (shortcuts no-op
  // while typing). The full player's own surface is a safe click target.
  await page.getByTestId('full-player').click({ position: { x: 5, y: 5 } });
  await page.keyboard.press(key);
});

Then('the full player shows the next-up track', async ({ page }) => {
  // With a multi-track queue playing, the full player shows a "Next: <song>"
  // hint above the queue. It carries the upcoming track's name.
  const hint = page.getByTestId('full-player-next-up');
  await expect(hint).toBeVisible({ timeout: DATA_WAIT });
  await expect(hint).toContainText('Next');
});

Then('shuffle is on', async ({ page }) => {
  // The shuffle control gains the "--on" state class when active.
  const shuffle = page.getByTestId('full-player-shuffle');
  await expect(shuffle).toHaveClass(/fullplayer__ctl--on/, { timeout: DATA_WAIT });
});

When('I tap the repeat button', async ({ page }) => {
  await page.getByTestId('full-player-repeat').click({ force: true });
});

Then('repeat is set to {string}', async ({ page }, mode: string) => {
  // The repeat control's aria-label reflects the current mode (off/all/one).
  await expect(page.getByTestId('full-player-repeat')).toHaveAttribute(
    'aria-label',
    `Repeat ${mode}`,
    { timeout: DATA_WAIT },
  );
});

When('I open lyrics', async ({ page }) => {
  const btn = page.getByTestId('full-player-lyrics');
  await btn.scrollIntoViewIfNeeded();
  await btn.click({ force: true });
});

Then('the lyrics sheet is shown', async ({ page }) => {
  await expect(page.getByTestId('lyrics-sheet')).toBeVisible({ timeout: DATA_WAIT });
  // Either lyric lines or a titled empty state resolves — never a hung spinner.
  await expect(page.getByTestId('lyrics-lines').or(page.getByTestId('load-empty'))).toBeAttached({
    timeout: DATA_WAIT,
  });
});

When('I open the queue', async ({ page }) => {
  const btn = page.getByTestId('full-player-queue');
  await btn.scrollIntoViewIfNeeded();
  await btn.click({ force: true });
  await expect(page.getByTestId('queue-view')).toBeVisible({ timeout: DATA_WAIT });
});

Then('I can save the queue as a playlist', async ({ page }) => {
  // The "Save as playlist" action prompts for a name (a real playlist create
  // would mutate the shared server, so we assert the prompt opens, not submit).
  const save = page.getByTestId('queue-save');
  await expect(save).toBeVisible({ timeout: DATA_WAIT });
  await save.click({ force: true });
  // The name prompt (an IonAlert) opens. Other alerts may be mounted-but-hidden,
  // so match the one showing our header rather than the bare element.
  await expect(page.locator('ion-alert:has-text("Save queue as playlist")')).toBeVisible({
    timeout: DATA_WAIT,
  });
});

Then('the queue rows show no move buttons', async ({ page }) => {
  await expect(page.getByTestId('queue-row').first()).toBeVisible({ timeout: DATA_WAIT });
  await expect(page.getByTestId('queue-row-up')).toHaveCount(0);
});

When('I tap Edit in the queue', async ({ page }) => {
  const edit = page.getByTestId('queue-edit');
  await expect(edit).toBeVisible({ timeout: DATA_WAIT });
  await edit.click({ force: true });
  await expect(edit).toHaveText('Done');
});

Then('the queue rows show move buttons', async ({ page }) => {
  await expect(page.getByTestId('queue-row-up').first()).toBeVisible({ timeout: DATA_WAIT });
  await expect(page.getByTestId('queue-row-down').first()).toBeVisible();
});

When('I tap the artist in the full player', async ({ page }) => {
  // The artist line under the now-playing title links to the artist page.
  const link = page.getByTestId('full-player-artists').getByRole('link').first();
  await expect(link).toBeVisible({ timeout: DATA_WAIT });
  await link.click({ force: true });
});

Then('I see the artist page', async ({ page }) => {
  await expect(page.getByTestId('artist-radio')).toBeAttached({ timeout: DATA_WAIT });
});

Then("the full player's play button is fully in view", async ({ page }) => {
  // On a desktop window the player is a card, not a full-screen sheet: the
  // transport must be visible without scrolling the card (Ionic's default 600 px
  // card used to cut it off). ratio 1 = no part of the button is clipped.
  await expect(page.getByTestId('full-player-toggle')).toBeInViewport({ ratio: 1 });
});

// What iOS does to a paused track it has been holding for a long time: the
// stream it was decoding is gone, so the element ends up pointed at something
// it cannot play and fires a REAL error (no faked event). Recovery can then
// only come from a fresh load — which is the point of the scenario.
When("the paused track's stream dies", async ({ page }) => {
  await page.evaluate(() => {
    const audio = document.querySelector('audio');
    if (!audio) throw new Error('no audio element');
    audio.src = 'data:audio/mpeg;base64,AAAAAAAA';
    audio.load();
  });
  await page.waitForFunction(() => !!document.querySelector('audio')?.error, undefined, {
    timeout: DATA_WAIT,
  });
});

Then('the Now-Playing bar offers to retry', async ({ page }) => {
  await expect(page.getByTestId('mini-failed-hint')).toBeVisible({ timeout: DATA_WAIT });
});

Then('the Now-Playing bar no longer offers to retry', async ({ page }) => {
  await expect(page.getByTestId('mini-failed-hint')).toHaveCount(0, { timeout: DATA_WAIT });
});

When('I press play in the Now-Playing bar', async ({ page }) => {
  // The bar carries its own play button on a phone; on a desktop window that
  // one is hidden and the bar's transport row (PlayerControls) carries it.
  const desktop = page.getByTestId('npbar-toggle');
  const phone = page.getByTestId('now-playing-toggle');
  const play = (await desktop.isVisible()) ? desktop : phone;
  await play.click();
});

Then('the full player offers to retry', async ({ page }) => {
  await expect(page.getByTestId('player-failed-hint')).toBeVisible({ timeout: DATA_WAIT });
});

Then("the full player shows the track's album and release year", async ({ page, $testInfo }) => {
  // Every "love" track in the fixture library belongs to one of two tagged
  // albums, so the line is asserted against that real data — not just "some text".
  const line = page.getByTestId('full-player-album');
  await expect(line).toBeVisible({ timeout: DATA_WAIT });
  await expect(line).toHaveText(/^(Neon Letters · 2021|Love Letters EP · 2023)$/);
  // The PR demo artifact: the full player with its new album · year line.
  await page.screenshot({ path: $testInfo.outputPath('full-player-album-year.png') });
});

When('I tap the album in the full player', async ({ page }) => {
  const link = page.getByTestId('full-player-album').getByRole('link');
  await expect(link).toBeVisible({ timeout: DATA_WAIT });
  await link.click({ force: true });
});

Then('I see the album page', async ({ page }) => {
  await expect(page.getByTestId('album-detail')).toBeVisible({ timeout: DATA_WAIT });
});
