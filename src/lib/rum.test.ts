import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('./jellyfinConfig', () => ({
  apiUrl: (path: string) => `https://jf.test${path}`,
  authHeaders: (token?: string) => ({ Authorization: `MediaBrowser Token="${token}"` }),
}));
const session = vi.hoisted(() => ({ current: { token: 'tok', userId: 'u1' } as object | null }));
vi.mock('./sessionStore', () => ({ getSession: () => session.current }));

import { __resetTelemetry, RUM_PATH, startTelemetry, telemetry } from './rum';
import { writeForceOffline } from '../features/settings/forceOfflineStore';
import { FLUSH_INTERVAL_MS } from './telemetry';

const fetchMock = vi.fn();

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('fetch', fetchMock);
  fetchMock.mockResolvedValue({ ok: true });
  window.__CADENCE_CONFIG__ = { telemetry: true };
  session.current = { token: 'tok', userId: 'u1' };
});

afterEach(async () => {
  // Drain whatever a test counted so the next starts clean.
  window.__CADENCE_CONFIG__ = { telemetry: false };
  await telemetry.flush();
  __resetTelemetry();
  writeForceOffline(false);
  vi.unstubAllGlobals();
  vi.useRealTimers();
  fetchMock.mockReset();
  delete window.__CADENCE_CONFIG__;
});

const lastBody = () => JSON.parse(fetchMock.mock.calls.at(-1)?.[1].body as string);

describe('rum (the app telemetry instance)', () => {
  it('posts a batch to /Cadence/Rum as the signed-in user, with keepalive', async () => {
    telemetry.track('search');
    telemetry.track('search');
    await telemetry.flush();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`https://jf.test${RUM_PATH}`);
    expect(init).toMatchObject({
      method: 'POST',
      keepalive: true,
      headers: {
        Authorization: 'MediaBrowser Token="tok"',
        'Content-Type': 'application/json',
      },
    });
    expect(lastBody()).toEqual({ events: [{ name: 'search', count: 2 }] });
  });

  it('sends nothing while the server has not turned telemetry on', async () => {
    window.__CADENCE_CONFIG__ = {};
    telemetry.track('search');
    await telemetry.flush();
    startTelemetry();
    vi.advanceTimersByTime(FLUSH_INTERVAL_MS * 2);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(telemetry.pending()).toEqual([]);
  });

  it('never touches the server in forced offline mode or signed out — the counts wait', async () => {
    telemetry.track('offline_entered');
    writeForceOffline(true);
    await telemetry.flush();
    expect(fetchMock).not.toHaveBeenCalled();
    writeForceOffline(false);
    session.current = null;
    await telemetry.flush();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(telemetry.pending()).toEqual([{ name: 'offline_entered', count: 1 }]);
    session.current = { token: 'tok', userId: 'u1' };
    await telemetry.flush();
    expect(lastBody()).toEqual({ events: [{ name: 'offline_entered', count: 1 }] });
  });

  it('a non-2xx reply is a failed delivery (kept for later), never an exception', async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 404 });
    telemetry.track('search');
    await expect(telemetry.flush()).resolves.toBeUndefined();
    expect(telemetry.pending()).toEqual([{ name: 'search', count: 1 }]);
  });

  it('startTelemetry counts the launch once and flushes on hidden, pagehide and the schedule', async () => {
    startTelemetry();
    startTelemetry();
    expect(telemetry.pending()).toEqual([{ name: 'app_launched', count: 1 }]);

    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
    await vi.advanceTimersByTimeAsync(0);
    expect(lastBody()).toEqual({ events: [{ name: 'app_launched', count: 1 }] });

    telemetry.track('play_started');
    window.dispatchEvent(new Event('pagehide'));
    await vi.advanceTimersByTimeAsync(0);
    expect(lastBody()).toEqual({ events: [{ name: 'play_started', count: 1 }] });

    telemetry.track('download_started');
    await vi.advanceTimersByTimeAsync(FLUSH_INTERVAL_MS);
    expect(lastBody()).toEqual({ events: [{ name: 'download_started', count: 1 }] });
    expect(fetchMock).toHaveBeenCalledTimes(3);
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
  });
});
