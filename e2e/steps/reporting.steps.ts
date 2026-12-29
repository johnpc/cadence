import { createBdd } from 'playwright-bdd';
import { expect } from '@playwright/test';
import { DATA_WAIT } from './timeouts';

const { Then } = createBdd();

/** What Jellyfin's /Sessions says about THIS app's session, read from inside
 * the page with the app's own token and DeviceId (so no second device appears).
 * `why` explains a miss, so a failed poll says what the server actually held. */
interface SessionView {
  playing: boolean;
  paused: boolean;
  why?: string;
}

// Runs INSIDE the page (serialised by Playwright), so it can close over nothing:
// the server URL comes in as its argument.
async function readSession(serverUrl: string): Promise<SessionView> {
  const miss = (why: string): SessionView => ({ playing: false, paused: false, why });
  const raw = localStorage.getItem('CapacitorStorage.cadence.session');
  const device = localStorage.getItem('CapacitorStorage.cadence.device-id');
  const token = raw ? (JSON.parse(raw) as { token?: string }).token : undefined;
  if (!token || !device) return miss(`no token/device (token ${!!token}, device ${device})`);
  const auth = `MediaBrowser Client="Cadence", Device="${device}", DeviceId="${device}", Version="e2e", Token="${token}"`;
  let res: Response;
  try {
    res = await fetch(`${serverUrl}/Sessions`, { headers: { Authorization: auth } });
  } catch (e) {
    return miss(`fetch ${serverUrl}/Sessions threw ${String(e)}`);
  }
  if (!res.ok) return miss(`/Sessions -> ${res.status}`);
  const sessions = (await res.json()) as {
    DeviceId: string;
    NowPlayingItem?: { Id: string };
    PlayState?: { IsPaused?: boolean };
  }[];
  const mine = sessions.find((s) => s.DeviceId === device && s.NowPlayingItem);
  if (!mine)
    return miss(
      `no playing session for ${device}; saw ${sessions.map((s) => `${s.DeviceId}:${s.NowPlayingItem ? 'playing' : 'idle'}`).join(', ')}`,
    );
  return { playing: true, paused: mine.PlayState?.IsPaused === true };
}

/**
 * The server-side truth behind play counts and every stats tool: a session
 * reported "playing" while the user had paused was booked as listening time
 * (a 3-minute song once logged 24 h). Progress reports go out every 10 s, so
 * the server's view follows a pause within one interval.
 */
Then(
  "Jellyfin shows this device's session as {word}",
  async ({ page }, state: 'playing' | 'paused') => {
    const serverUrl = (process.env.VITE_JELLYFIN_URL ?? '').replace(/\/+$/, '');
    await expect
      .poll(() => page.evaluate(readSession, serverUrl), { timeout: DATA_WAIT, intervals: [1000] })
      .toMatchObject({ playing: true, paused: state === 'paused' });
  },
);
