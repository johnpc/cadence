import { createBdd } from 'playwright-bdd';
import { expect, type Page } from '@playwright/test';
import { DATA_WAIT } from './timeouts';

const { When, Then } = createBdd();

const rows = (page: Page) => page.getByTestId('audiobooks').getByTestId('book-row');
const rowOf = (page: Page, title: string) => rows(page).filter({ hasText: title }).first();

Then("the book's page says it is ready to read along", async ({ page }) => {
  const badge = page.getByTestId('book-header').getByTestId('readalong-badge');
  await expect(badge).toHaveAttribute('data-status', 'ready', { timeout: DATA_WAIT });
  await expect(badge).toHaveText('Read along');
});

When('I filter the books to {string}', async ({ page }, label: string) => {
  const chip = page
    .getByRole('group', { name: 'Filter books' })
    // exact: "Finished" must not also match "Hide finished".
    .getByRole('button', { name: label, exact: true });
  await chip.click({ timeout: DATA_WAIT });
  await expect(chip).toHaveAttribute('aria-pressed', 'true');
});

Then('only {string} is listed', async ({ page }, title: string) => {
  // Every row left (both sections) is that book, and it is there.
  await expect(rowOf(page, title)).toBeVisible({ timeout: DATA_WAIT });
  await expect(rows(page).filter({ hasNotText: title })).toHaveCount(0);
});

Then('{string} is listed again', async ({ page }, title: string) => {
  await expect(rowOf(page, title)).toBeVisible({ timeout: DATA_WAIT });
});

When('I open the book {string}', async ({ page }, title: string) => {
  await rowOf(page, title).getByTestId('book-row-open').click({ timeout: DATA_WAIT });
  // Ionic keeps a previously opened book's page mounted in the tab's outlet
  // (and re-renders it for the new route), so a scenario that opens a second
  // book sees two titles: the page just pushed is the LAST one in the DOM.
  await expect(page.getByTestId('book-title').last()).toHaveText(title, { timeout: DATA_WAIT });
});

Then("the book's page says it is still aligning", async ({ page }) => {
  const badge = page.getByTestId('book-header').getByTestId('readalong-badge');
  await expect(badge).toHaveText('Aligning…', { timeout: DATA_WAIT });
});
