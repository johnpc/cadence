import { createBdd } from 'playwright-bdd';
import { expect, type Page } from '@playwright/test';
import { DATA_WAIT } from './timeouts';
import { bookFinishedDays, login, setBookFinishedOn } from './jellyfinApi';

const { Given, When, Then } = createBdd();
const USERNAME = process.env.TEST_USERNAME;
const PASSWORD = process.env.TEST_PASSWORD;

const rows = (page: Page) => page.getByTestId('audiobooks').getByTestId('book-row');
const rowOf = (page: Page, title: string) => rows(page).filter({ hasText: title }).first();

// --- Setup: real server state, never assumed -----------------------------------

Given('the book {string} was finished on {string}', async ({ page: _page }, title, day) => {
  const s = await login(USERNAME as string, PASSWORD as string);
  await setBookFinishedOn(s, title as string, day as string);
});

// --- The log ---------------------------------------------------------------------

Then(
  'the finished list shows {string} before {string}',
  async ({ page }, first: string, second: string) => {
    // Order is read off the RENDERED rows (newest finished first), after both
    // have arrived from the server — not off a URL or a chip state.
    await expect(rowOf(page, first)).toBeVisible({ timeout: DATA_WAIT });
    await expect(rowOf(page, second)).toBeVisible({ timeout: DATA_WAIT });
    await expect
      .poll(
        async () => {
          const titles = await rows(page).allInnerTexts();
          const a = titles.findIndex((t) => t.includes(first));
          const b = titles.findIndex((t) => t.includes(second));
          return a >= 0 && b >= 0 && a < b;
        },
        { timeout: DATA_WAIT, message: `"${first}" should be listed before "${second}"` },
      )
      .toBe(true);
  },
);

Then('the finished years read {string} then {string}', async ({ page, $testInfo }, a, b) => {
  const years = page.getByTestId('finished-year-title');
  await expect(years).toHaveText([a as string, b as string], { timeout: DATA_WAIT });
  // Each year header carries its real count ("1 book" / "N books").
  const counts = page.getByTestId('finished-year-count');
  await expect(counts.first()).toHaveText(/^\d+ books?$/);
  const phone = (page.viewportSize()?.width ?? 1280) < 600;
  await page.screenshot({
    path: $testInfo.outputPath(phone ? 'finished-view-phone.png' : 'finished-view-desktop.png'),
  });
});

Then('the {string} filter is not offered', async ({ page }, label: string) => {
  await expect(
    page.getByRole('group', { name: 'Filter books' }).getByRole('button', { name: label }),
  ).toHaveCount(0);
});

When('the app is at phone width', async ({ page }) => {
  // Narrow the SAME session (the desktop nav already brought us here); the
  // responsive layout must reflow to the phone shell without a reload.
  await page.setViewportSize({ width: 390, height: 844 });
});

Then('the first year header and its first dated row are both in view', async ({ page }) => {
  // A real layout check at a phone's width: the first year header and its first
  // dated row are fully inside the viewport, and the chips still show Finished.
  await expect(page.getByTestId('finished-year-title').first()).toBeInViewport({
    ratio: 1,
    timeout: DATA_WAIT,
  });
  const firstRow = page.getByTestId('finished-year').first().getByTestId('book-row').first();
  await expect(firstRow).toBeInViewport({ ratio: 1 });
  await expect(firstRow).toContainText(/Finished [A-Z][a-z]{2} \d{1,2}, \d{4}/);
  await expect(page.getByTestId('book-filter-finished')).toHaveAttribute('aria-pressed', 'true');
});

// --- Changing the date -------------------------------------------------------------

/** Fill the "Finished on" prompt's native date field and save. */
async function saveFinishedDate(page: Page, day: string): Promise<void> {
  // Other alerts (e.g. the hidden "New playlist" prompt) share the tag — pick ours.
  const alert = page.locator('ion-alert[header="Finished on"]');
  await expect(alert).toBeVisible({ timeout: DATA_WAIT });
  await alert.locator('input[type="date"]').fill(day);
  await alert.getByRole('button', { name: 'Save' }).click();
  await expect(alert).toHaveCount(0, { timeout: DATA_WAIT });
}

When(
  'I set the finish date of {string} to {string} from the list',
  async ({ page, $testInfo }, title: string, day: string) => {
    await rowOf(page, title).getByTestId('book-row-more').click({ timeout: DATA_WAIT });
    const sheet = page.locator('ion-action-sheet');
    await expect(sheet).toBeVisible({ timeout: DATA_WAIT });
    await sheet.getByRole('button', { name: 'Set finished date…' }).click();
    await expect(sheet).toHaveCount(0, { timeout: DATA_WAIT });
    await expect(page.locator('ion-alert[header="Finished on"]')).toBeVisible({
      timeout: DATA_WAIT,
    });
    await page.screenshot({ path: $testInfo.outputPath('finished-date-prompt.png') });
    await saveFinishedDate(page, day);
  },
);

/** Tomorrow as `yyyy-mm-dd` in this machine's timezone (the browser runs here too). */
function tomorrow(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

Then('I cannot set the finish date of {string} to tomorrow', async ({ page, $testInfo }, title) => {
  // The native `max` only guides a picker; a typed date gets past it. The app
  // itself must refuse: the prompt stays open, a toast says why, and (next step)
  // the server still holds the old date.
  await rowOf(page, title as string)
    .getByTestId('book-row-more')
    .click({ timeout: DATA_WAIT });
  const sheet = page.locator('ion-action-sheet');
  await expect(sheet).toBeVisible({ timeout: DATA_WAIT });
  await sheet.getByRole('button', { name: 'Set finished date…' }).click();
  const alert = page.locator('ion-alert[header="Finished on"]');
  await expect(alert).toBeVisible({ timeout: DATA_WAIT });
  await alert.locator('input[type="date"]').fill(tomorrow());
  await alert.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText("A finish date can't be in the future")).toBeVisible({
    timeout: DATA_WAIT,
  });
  await expect(alert).toBeVisible();
  await page.screenshot({ path: $testInfo.outputPath('finished-date-future-refused.png') });
  await alert.getByRole('button', { name: 'Cancel' }).click();
  await expect(alert).toHaveCount(0, { timeout: DATA_WAIT });
});

Then(
  'the server holds {string} as the finish date of every part of {string}',
  async ({ page: _page }, day: string, title: string) => {
    const s = await login(USERNAME as string, PASSWORD as string);
    await expect
      .poll(
        async () => {
          const days = await bookFinishedDays(s, title);
          return days.length > 0 && days.every((d) => d === day);
        },
        { timeout: DATA_WAIT, message: `every part of "${title}" should be finished on ${day}` },
      )
      .toBe(true);
  },
);

Then("the book's page says it was finished on {string}", async ({ page }, date: string) => {
  // Read back from the RE-FETCHED library (the header's meta line is server state).
  const header = page.getByTestId('book-header');
  await expect(header.getByTestId('book-progress-label')).toContainText(`Finished ${date}`, {
    timeout: DATA_WAIT,
  });
  await expect(header.getByTestId('book-finished-date')).toHaveText(/Change date/);
});

When("I change the finish date to {string} on the book's page", async ({ page }, day: string) => {
  await page.getByTestId('book-header').getByTestId('book-finished-date').click();
  await saveFinishedDate(page, day);
});
