import { createBdd } from 'playwright-bdd';
import { DATA_WAIT } from './timeouts';
import { expect, type Page } from '@playwright/test';
import { logout } from './jellyfinApi';

const { Given, When, Then, Before, After } = createBdd();

const USERNAME = process.env.TEST_USERNAME;
const PASSWORD = process.env.TEST_PASSWORD;

// Revoke the UI session's Jellyfin token after EVERY scenario, so sessions never
// accumulate server-side. The app persists the session under Capacitor
// Preferences' localStorage key (CapacitorStorage.cadence.session); read the
// token from the page and log it out via the API. Best-effort: teardown must
// never fail a scenario, and the page may already be closed / signed out.
After(async ({ page }) => {
  try {
    const token = await page.evaluate(() => {
      const raw = localStorage.getItem('CapacitorStorage.cadence.session');
      if (!raw) return null;
      try {
        return (JSON.parse(raw) as { token?: string }).token ?? null;
      } catch {
        return null;
      }
    });
    if (token) await logout(token);
  } catch {
    /* page gone / navigation in flight — nothing to clean up */
  }
});

/** Primary-nav label → sidebar testid (desktop). */
export const NAV_TESTID: Record<string, string> = {
  Home: 'nav-home',
  Search: 'nav-search',
  'Your Library': 'nav-library',
  Audiobooks: 'nav-audiobooks',
  Discover: 'nav-discover',
};

/** Click a primary-nav destination, working in both layouts: the desktop
 * sidebar link or the mobile tab button — whichever is actually visible (both
 * are in the DOM; the inactive layout is display:none). */
/** The active library list: the desktop sidebar's copy when visible, else the
 * mobile /library page's. Both carry data-testid="library-list", so scope to
 * the surface that's actually on screen. */
export function libraryList(page: Page) {
  const sidebar = page.getByTestId('desktop-sidebar');
  return sidebar.getByTestId('library-list');
}

/** Nav label → the route path its link points at, so navigation can be
 * confirmed rather than assumed (a click that races the route transition
 * otherwise leaves the next step running on the previous page). */
const NAV_PATH: Record<string, RegExp> = {
  Home: /\/home$/,
  Search: /\/search$/,
  'Your Library': /\/library/,
  Audiobooks: /\/audiobooks$/,
  Discover: /\/discover/,
};

/** Where a nav label's tab button reads differently from its sidebar link: the
 * phone tab bar says "Books" for the Audiobooks destination. */
const NAV_TAB_LABEL: Record<string, string | RegExp> = { Audiobooks: /^(Books|Your Bookshelf)$/ };

export async function navigate(page: Page, label: string): Promise<void> {
  // Ionic's IonRouterOutlet intermittently DROPS a nav click — the click lands
  // on the link but the router transition is a no-op, leaving the app on the
  // previous tab. It's a genuine, measurable race (~1-in-15 even on a fully
  // settled app; higher on the just-mounted post-sign-in shell). No amount of
  // "wait before clicking" fully removes it, so the robust fix is to click and
  // VERIFY the route changed, re-issuing the click if it didn't. This mirrors
  // what a real user does (tap again when a tap seems ignored).
  const path = NAV_PATH[label];
  const target = () => {
    const sidebar = page.getByTestId(NAV_TESTID[label]);
    return sidebar
      .waitFor({ state: 'visible', timeout: 5_000 })
      .then(() => sidebar)
      .catch(() => page.locator('ion-tab-button', { hasText: NAV_TAB_LABEL[label] ?? label }));
  };
  await expect(async () => {
    (await target()).click().catch(() => undefined);
    if (path) await expect(page).toHaveURL(path, { timeout: 3_000 });
  }).toPass({ timeout: DATA_WAIT });
}

/** Type a search term and wait for a result inside `sectionTestId` to attach,
 * re-firing the query if the first attempt yields nothing in time. Mirrors a
 * real user re-typing when a search is slow, and exercises the query-retry
 * path — so a single transient Jellyfin hiccup doesn't fail the run. The result
 * is the first `resultTestId` (default track-row-play) within the section. */
export async function searchUntilResults(
  page: Page,
  term: string,
  sectionTestId: string,
  resultTestId = 'track-row-play',
): Promise<void> {
  const result = page.getByTestId(sectionTestId).getByTestId(resultTestId).first();
  for (let attempt = 0; attempt < 3; attempt++) {
    // Re-resolve the input EACH attempt: the Search view can re-mount as the route
    // settles (esp. arriving from another route under contention), which staled a
    // once-captured handle and made fill() time out. A fresh locator + a bounded
    // actionability wait, then a single fill, avoids the stale-handle race and the
    // fill('')→fill(term) two-step that could straddle a re-render.
    const input = page.getByTestId('search-input').locator('input');
    await expect(input).toBeVisible({ timeout: DATA_WAIT });
    await input.fill(term).catch(() => undefined);
    try {
      await expect(result).toBeAttached({ timeout: 20_000 });
      return;
    } catch {
      if (attempt === 2)
        throw new Error(`No "${resultTestId}" in "${sectionTestId}" after 3 tries`);
    }
  }
}

// A fixed DeviceId per e2e run. ensureDeviceId reads it from the
// Capacitor-Preferences localStorage key, so every scenario/retry in a run reuses
// ONE Jellyfin session instead of minting a fresh device each time — which
// otherwise piles up thousands of sessions and slows Jellyfin auth to a crawl.
// CRUCIAL for parallel CI: Jellyfin keys a playback session per (user, DeviceId),
// and every acceptance area signs in as the SAME cadence-test user. A single
// shared DeviceId across concurrent matrix shards made them collide on ONE
// server-side session and clobber each other's state (areas passed alone, failed
// together — the real root cause of the "stampede flake"). So CI sets a distinct
// E2E_DEVICE_ID per area (see ci.yml); the default is only for local single runs.
const E2E_DEVICE_ID = process.env.E2E_DEVICE_ID || 'cadence-e2e-fixed-device';
const DEVICE_KEY = 'CapacitorStorage.cadence.device-id';

// Seed the fixed DeviceId via an init script — it runs BEFORE any app code on
// every navigation, so the app's ensureDeviceId() finds it already present and
// never mints a random one. (Seeding after goto() raced the app's own async
// Preferences.set of a fresh UUID, which clobbered the seed — so every scenario
// still authenticated as a new device and the sessions kept piling up.)
Before(async ({ page }) => {
  await page.addInitScript(
    ([key, id]) => {
      if (!localStorage.getItem(key)) localStorage.setItem(key, id);
      // Disable Ionic route/gesture animations for deterministic transitions —
      // App.tsx reads this before setupIonicReact(). Instant transitions remove
      // the window where Ionic drops nav clicks / keeps a stale hidden page.
      (window as unknown as { __CADENCE_E2E__?: boolean }).__CADENCE_E2E__ = true;
    },
    [DEVICE_KEY, E2E_DEVICE_ID],
  );
});

Given('I open the app', async ({ page }) => {
  await page.goto('/');
});

const sessionTokenPresent = (page: Page) =>
  page.evaluate(() => Object.keys(localStorage).some((k) => k.includes('cadence.session')));

/**
 * Sign the test user in from the current page IF the sign-in form is showing.
 * Idempotent — a no-op when already signed in. Reused by the "I am signed in"
 * background AND by any step that does a full reload (page.goto), because the
 * reload's optimistic session validate can transiently 401 under tunnel load and
 * bounce back to sign-in; re-authenticating in place recovers deterministically.
 */
export async function ensureSignedIn(page: Page): Promise<void> {
  if (
    (await page.getByTestId('signin-submit').count()) === 0 &&
    (await sessionTokenPresent(page))
  ) {
    return;
  }
  await page.getByTestId('signin-username').fill(USERNAME as string);
  await page.getByTestId('signin-password').fill(PASSWORD as string);
  // Jellyfin's AuthenticateByName (PBKDF2 + cloudflared cold path) is erratic
  // under CI load — measured 0.3s..40s against the live server, settling only
  // after several hits. One submit that spikes past the app's 30s request
  // timeout, or a transient error, fails the whole run. So RE-SUBMIT — but only
  // when the previous attempt has DEFINITIVELY finished: either the app surfaced
  // the inline auth error, or the submit button is idle again (not mid-request).
  // Firing a fresh click while one is still in flight would stack concurrent
  // PBKDF2 auths and make the CPU-bound endpoint slower (thundering herd).
  await expect(async () => {
    if (await sessionTokenPresent(page)) return;
    const submit = page.getByTestId('signin-submit');
    await submit.click().catch(() => undefined);
    await Promise.race([
      page
        .waitForFunction(
          () => Object.keys(localStorage).some((k) => k.includes('cadence.session')),
          undefined,
          { timeout: 32_000 },
        )
        .catch(() => undefined),
      page
        .getByTestId('signin-error')
        .waitFor({ timeout: 32_000 })
        .catch(() => undefined),
    ]);
    expect(await sessionTokenPresent(page)).toBe(true);
  }).toPass({ timeout: 120_000 });
  // The session key is written a beat BEFORE the router replaces /signin with
  // the destination — so waiting on the key alone lets the next step race the
  // route transition. Wait for the sign-in form to actually go away.
  await expect(page.getByTestId('signin-submit')).toHaveCount(0, { timeout: DATA_WAIT });
}

Given('I am signed in', async ({ page }) => {
  await page.goto('/');
  await ensureSignedIn(page);
  // The token lands in storage BEFORE the app finishes its post-auth refresh
  // and swaps the sign-in gate for the shell. Wait for the gate to go, so the
  // next step acts on the real app rather than racing that hand-off.
  await expect(page.getByTestId('signin-submit')).toHaveCount(0, { timeout: DATA_WAIT });
});

Then('I see the sign-in screen', async ({ page }) => {
  await expect(page.getByTestId('signin-submit')).toBeVisible();
});

Then('I see the {string} tab', async ({ page }, label: string) => {
  // Desktop (CI width) shows the sidebar nav; mobile shows the tab bar. The
  // sidebar link is always in the DOM at desktop width.
  await expect(page.getByTestId(NAV_TESTID[label])).toBeVisible();
});

When('I tap the {string} tab', async ({ page }, label: string) => {
  await navigate(page, label);
});

Then('I see the search placeholder', async ({ page }) => {
  await expect(page.getByTestId('search-input')).toBeVisible();
  await expect(page.getByTestId('search-idle')).toBeVisible();
});

When('I collapse the sidebar', async ({ page }) => {
  await page.getByTestId('sidebar-collapse').click();
});

Then('the sidebar is collapsed', async ({ page }) => {
  await expect(page.getByTestId('sidebar-collapse')).toHaveAttribute('aria-expanded', 'false');
});

Then('the sidebar is expanded', async ({ page }) => {
  await expect(page.getByTestId('sidebar-collapse')).toHaveAttribute('aria-expanded', 'true');
});

When('I press the search hotkey', async ({ page }) => {
  // Wait for the shell (which mounts the "/" listener) to be ready, then focus
  // neutral chrome so "/" isn't typed into a field, and press it.
  await expect(page.getByTestId('home-shelves')).toBeAttached({ timeout: DATA_WAIT });
  await page.locator('body').click({ position: { x: 5, y: 5 } });
  await expect(async () => {
    await page.keyboard.press('/');
    await expect(page).toHaveURL(/\/search$/, { timeout: 2_000 });
  }).toPass({ timeout: DATA_WAIT });
});

Then('the search box is focused', async ({ page }) => {
  // "/" navigates to Search and focuses its input (Spotify-style). Assert the
  // route landed first, then that the searchbar's inner input holds focus.
  await expect(page).toHaveURL(/\/search$/, { timeout: DATA_WAIT });
  await expect(page.getByTestId('search-input').locator('input')).toBeFocused({
    timeout: DATA_WAIT,
  });
});

When('I press the shortcuts-help hotkey', async ({ page }) => {
  // Wait for the shell (which mounts the "?" listener) to be ready, then focus
  // neutral chrome so "?" isn't typed into a field, and press it.
  await expect(page.getByTestId('home-shelves')).toBeAttached({ timeout: DATA_WAIT });
  await page.locator('body').click({ position: { x: 5, y: 5 } });
  await expect(async () => {
    await page.keyboard.press('?');
    await expect(page.getByTestId('shortcuts-help')).toBeVisible({ timeout: 2_000 });
  }).toPass({ timeout: DATA_WAIT });
});

Then('I see the keyboard shortcuts overlay', async ({ page }) => {
  await expect(page.getByTestId('shortcuts-help')).toBeVisible({ timeout: DATA_WAIT });
  // The overlay lists real shortcut rows (Space = play/pause among them).
  await expect(page.getByTestId('shortcut-row').first()).toBeVisible();
  await expect(page.getByText('Play / pause')).toBeVisible();
});

When('the device goes offline', async ({ page }) => {
  // Ensure the shell (which mounts the offline banner) is up before toggling,
  // so the state change lands on a mounted listener rather than mid-transition.
  await expect(page.getByTestId('home-shelves')).toBeAttached({ timeout: DATA_WAIT });
  await page.context().setOffline(true);
});

Then('I see the offline banner', async ({ page }) => {
  await expect(page.getByTestId('offline-banner')).toBeVisible({ timeout: DATA_WAIT });
});

When('the device comes back online', async ({ page }) => {
  await page.context().setOffline(false);
});

Then('the offline banner is gone', async ({ page }) => {
  await expect(page.getByTestId('offline-banner')).toHaveCount(0, { timeout: DATA_WAIT });
});

When('I navigate to an unknown URL', async ({ page }) => {
  await page.goto('/this-route-does-not-exist');
});

Then('I see the not-found page', async ({ page }) => {
  await expect(page.getByTestId('not-found')).toBeVisible({ timeout: DATA_WAIT });
  await expect(page.getByText('404')).toBeVisible();
});

When('I tap {string} on the not-found page', async ({ page }, _label: string) => {
  await page.getByTestId('not-found-home').click();
});
