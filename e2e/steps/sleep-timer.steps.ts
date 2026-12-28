import { createBdd } from 'playwright-bdd';
import { expect, type Page } from '@playwright/test';
import { DATA_WAIT } from './timeouts';

const { Given, When, Then } = createBdd();

/** The one long-lived <audio>'s state, for assertions and failure messages. */
async function audio(page: Page): Promise<{
  paused: boolean;
  volume: number;
  currentTime: number;
  duration: number;
  src: string;
}> {
  return page.evaluate(() => {
    const a = document.querySelector('audio');
    if (!a) return { paused: true, volume: -1, currentTime: -1, duration: -1, src: '' };
    return {
      paused: a.paused,
      volume: a.volume,
      currentTime: a.currentTime,
      duration: a.duration,
      src: a.src,
    };
  });
}

/** Where the mobile-width screenshots for the PR are taken. */
const PHONE = { width: 390, height: 844 };

Given('a sleep-timer minute lasts {int} seconds', async ({ page }, seconds: number) => {
  // The seam is read by the dev server build only (import.meta.env.DEV): a
  // production bundle never shortens a minute. Set before the app loads.
  await page.addInitScript((ms: number) => {
    window.__CADENCE_SLEEP_MINUTE_MS = ms;
  }, seconds * 1000);
});

When('I set the sleep timer to {string}', async ({ page, $testInfo }, choice: string) => {
  const player = page.getByTestId('full-player');
  await player.getByTestId('sleep-button').click();
  const sheet = page.getByTestId('sleep-sheet');
  await expect(sheet).toBeVisible({ timeout: DATA_WAIT });
  const id =
    choice === 'End of chapter' ? 'sleep-chapter' : `sleep-minutes-${parseInt(choice, 10)}`;
  const option = sheet.getByTestId(id);
  await expect(option).toBeVisible();
  // The sheet as a listener sees it, phone-sized, for the PR.
  const desktop = page.viewportSize();
  await page.setViewportSize(PHONE);
  await page.screenshot({ path: $testInfo.outputPath(`sleep-sheet-${id}.png`) });
  if (desktop) await page.setViewportSize(desktop);
  await option.click();
  await expect(sheet).toBeHidden({ timeout: DATA_WAIT });
});

Then('the sleep button counts down', async ({ page, $testInfo }) => {
  const remaining = page.getByTestId('full-player').getByTestId('sleep-remaining');
  await expect(remaining).toBeVisible({ timeout: DATA_WAIT });
  await expect(remaining).toHaveText(/^\d+:\d\d$/);
  const first = await remaining.innerText();
  // It is a live countdown, not a static label: the reading falls.
  await expect.poll(async () => remaining.innerText(), { timeout: 5_000 }).not.toBe(first);
  const desktop = page.viewportSize();
  await page.setViewportSize(PHONE);
  await page.screenshot({ path: $testInfo.outputPath('sleep-countdown-phone.png') });
  if (desktop) await page.setViewportSize(desktop);
});

Then('the mini-player carries the sleep timer mark', async ({ page }) => {
  // The full player covers the bar, so attachment (not visibility) is the honest check.
  await expect(page.getByTestId('now-playing-sleep')).toBeAttached({ timeout: DATA_WAIT });
});

When('the sleep timer fades the audio out', async ({ page }) => {
  // The fade is real: the element's volume drops below the listener's level
  // before the deadline. Poll the element, not the clock.
  await expect.poll(async () => (await audio(page)).volume, { timeout: 40_000 }).toBeLessThan(0.95);
});

Then('playback is paused by the sleep timer', async ({ page, $testInfo }) => {
  await expect.poll(async () => (await audio(page)).paused, { timeout: 30_000 }).toBe(true);
  // The engine says paused too (not just the element): the transport shows Play.
  await expect(page.getByTestId('full-player-toggle')).toHaveAccessibleName('Play');
  await page.screenshot({ path: $testInfo.outputPath('sleep-paused.png') });
});

Then('the sleep timer is off', async ({ page }) => {
  const button = page.getByTestId('full-player').getByTestId('sleep-button');
  await expect(button).toHaveAttribute('data-sleep', 'off', { timeout: DATA_WAIT });
  await expect(page.getByTestId('full-player').getByTestId('sleep-remaining')).toHaveCount(0);
  await expect(page.getByTestId('now-playing-sleep')).toHaveCount(0);
});

When('I turn the sleep timer off', async ({ page }) => {
  await page.getByTestId('full-player').getByTestId('sleep-button').click();
  const sheet = page.getByTestId('sleep-sheet');
  await expect(sheet).toBeVisible({ timeout: DATA_WAIT });
  await sheet.getByTestId('sleep-off').click();
  await expect(sheet).toBeHidden({ timeout: DATA_WAIT });
});

When('I press play in the full player', async ({ page }) => {
  const toggle = page.getByTestId('full-player-toggle');
  await expect(toggle).toHaveAccessibleName('Play');
  await toggle.click({ force: true });
});

Then('the audio plays at full volume', async ({ page }) => {
  await expect
    .poll(async () => audio(page), { timeout: DATA_WAIT })
    .toMatchObject({ paused: false, volume: 1 });
});

When('the book plays to near the end of its first part', async ({ page }) => {
  // Real playback has to be under way (metadata, a position) before the
  // playhead is moved to 14 s before the part's end — close enough that the
  // whole timer runs inside a scenario, far enough that the fade is observable.
  await expect
    .poll(async () => (await audio(page)).duration, { timeout: DATA_WAIT })
    .toBeGreaterThan(60);
  await page.evaluate(() => {
    const a = document.querySelector('audio');
    if (a) a.currentTime = a.duration - 14;
  });
  await expect
    .poll(async () => {
      const a = await audio(page);
      return a.duration - a.currentTime;
    })
    .toBeLessThan(15);
});

Then('the player is still on the first part, not the next', async ({ page }) => {
  // Without the timer the engine advances to part 2 at the end of part 1 (a new
  // src, and the part label moves on). Require the paused player to settle at
  // the END of the same file, still labelled part 1 — the chapter bar's own
  // words, not a clock.
  const before = await audio(page);
  await expect
    .poll(async () => {
      const a = await audio(page);
      return a.paused && a.src === before.src && a.duration - a.currentTime < 2;
    })
    .toBe(true);
  await expect(page.getByTestId('full-player').getByText(/Part 1 of \d+/)).toBeVisible();
  const after = await audio(page);
  expect(after.src, 'the player moved on to another part').toBe(before.src);
});
