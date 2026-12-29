import { createBdd } from 'playwright-bdd';
import { expect } from '@playwright/test';
import { DATA_WAIT } from './timeouts';
import { login, setBookPosition } from './jellyfinApi';

const { Given, When, Then } = createBdd();
const USERNAME = process.env.TEST_USERNAME;
const PASSWORD = process.env.TEST_PASSWORD;

Given('the book {string} is a third of the way through', async ({ page: _page }, title: string) => {
  // Real server state: a saved position on the book, the way a real listen leaves it.
  const s = await login(USERNAME as string, PASSWORD as string);
  await setBookPosition(s, title, 1 / 3);
});

Then('the Continue reading shelf shows {string}', async ({ page, $testInfo }, title: string) => {
  const shelf = page.getByTestId('continue-reading-shelf');
  await expect(shelf.getByTestId('reading-card').filter({ hasText: title })).toBeVisible({
    timeout: DATA_WAIT,
  });
  await page.screenshot({ path: $testInfo.outputPath('home-continue-reading.png') });
});

When('I open {string} from Continue reading', async ({ page }, title: string) => {
  await page
    .getByTestId('continue-reading-shelf')
    .getByTestId('reading-card')
    .filter({ hasText: title })
    .getByTestId('reading-card-open')
    .click();
});
