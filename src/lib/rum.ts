/**
 * The app's one telemetry instance (see telemetry.ts for what it does), wired
 * to the real platform: batches go to the CadenceConfig plugin's
 * `POST /Cadence/Rum` as the signed-in user; the hidden signal is
 * `visibilitychange → hidden` + `pagehide`; the gate is the plugin config's
 * `telemetry` flag (false until the server says otherwise).
 *
 * The POST is a plain `fetch` with `keepalive`, not `request()`: a batch fired
 * while the page is going away must be allowed to outlive it, and a batch that
 * fails must never flip the app's reachability (the offline shell) — telemetry
 * is a bystander, never a signal. Forced offline mode is honoured: nothing is
 * sent (the counts wait).
 */
import { apiUrl, authHeaders } from './jellyfinConfig';
import { getSession } from './sessionStore';
import { readForceOffline } from '../features/settings/forceOfflineStore';
import { telemetryEnabled } from './runtimeConfig';
import { createTelemetry, type RumBatchEvent } from './telemetry';

export const RUM_PATH = '/Cadence/Rum';

async function postBatch(events: RumBatchEvent[]): Promise<void> {
  const token = getSession()?.token;
  if (!token || readForceOffline()) throw new Error('not now');
  const res = await fetch(apiUrl(RUM_PATH), {
    method: 'POST',
    headers: { ...authHeaders(token), 'Content-Type': 'application/json' },
    body: JSON.stringify({ events }),
    keepalive: true,
  });
  if (!res.ok) throw new Error(String(res.status));
}

function whenHidden(fn: () => void): () => void {
  const onVisibility = () => {
    if (document.visibilityState === 'hidden') fn();
  };
  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('pagehide', fn);
  return () => {
    document.removeEventListener('visibilitychange', onVisibility);
    window.removeEventListener('pagehide', fn);
  };
}

export const telemetry = createTelemetry({
  post: postBatch,
  isEnabled: telemetryEnabled,
  schedule: (fn, ms) => {
    const id = setTimeout(fn, ms);
    return () => clearTimeout(id);
  },
  whenHidden,
});

let started = false;

/**
 * Once the plugin config is known (after sign-in): arm the flush schedule and
 * count this launch. Once per page load; a no-op while telemetry is off, so a
 * server without the plugin (or with metrics disabled) never has a timer or a
 * listener installed for this.
 */
export function startTelemetry(): void {
  if (started || !telemetryEnabled()) return;
  started = true;
  telemetry.start();
  telemetry.track('app_launched');
}

/** Test-only: forget that the session was started. */
export const __resetTelemetry = (): void => {
  started = false;
};
