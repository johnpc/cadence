import { renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const pushMock = vi.fn();
const location = { pathname: '/', search: '' };
// One history object, like react-router's: a fresh object per render would re-run
// the hook's effect on every render and hide the dependency bug it guards against.
const historyMock = { push: (p: string) => pushMock(p), location };
vi.mock('react-router-dom', () => ({ useHistory: () => historyMock }));

let capturedHandler: ((e: { url: string }) => void) | null = null;
const removeMock = vi.fn();
const getLaunchUrl = vi.fn<[], Promise<{ url: string } | undefined>>();
let playQueueMock = vi.fn();
let session: { token: string } | null = { token: 't' };
let sessionListener: (() => void) | null = null;
vi.mock('../../lib/sessionStore', () => ({
  getSession: () => session,
  onSessionChange: (l: () => void) => {
    sessionListener = l;
    return () => {
      sessionListener = null;
    };
  },
}));
let nativeAvailable = false;
let environment: {
  simulator: boolean;
  autoplay: boolean;
  sleepSeconds?: number;
  sleepChapter?: boolean;
} = {
  simulator: false,
  autoplay: false,
};
const armSleepMock = vi.fn();
vi.mock('../player/engine/nativeAudioRegistry', () => ({
  nativeAudioImpl: () =>
    nativeAvailable ? { plugin: { getEnvironment: () => Promise.resolve(environment) } } : null,
}));
vi.mock('../player/usePlayer', () => ({
  usePlayer: () => ({ playQueue: playQueueMock, armSleep: armSleepMock }),
}));
const favoriteSongs = vi.fn(() => Promise.resolve([{ Id: 't1', Name: 'Song', Type: 'Audio' }]));
const getItemMock = vi.fn((id: string) =>
  Promise.resolve({ Id: id, Name: 'Hogfather', Type: 'AudioBook' }),
);
vi.mock('../../lib/jellyfinItems', () => ({
  getFavoriteSongs: () => favoriteSongs(),
  getItem: (id: string) => getItemMock(id),
}));
const setPlayContextMock = vi.fn();
vi.mock('../player/playContext', () => ({ setPlayContext: (c: unknown) => setPlayContextMock(c) }));
vi.mock('@capacitor/app', () => ({
  App: {
    addListener: vi.fn((_event: string, cb: (e: { url: string }) => void) => {
      capturedHandler = cb;
      return Promise.resolve({ remove: removeMock });
    }),
    getLaunchUrl: () => getLaunchUrl(),
  },
}));

import { useWidgetDeepLink } from './useWidgetDeepLink';

beforeEach(() => {
  getLaunchUrl.mockResolvedValue(undefined);
  location.pathname = '/';
  location.search = '';
});

afterEach(() => {
  vi.clearAllMocks();
  capturedHandler = null;
});

describe('useWidgetDeepLink', () => {
  it('routes to the parsed path on a widget open', async () => {
    renderHook(() => useWidgetDeepLink());
    capturedHandler?.({ url: 'cadence://open?path=%2Faudiobooks' });
    await vi.waitFor(() => expect(pushMock).toHaveBeenCalledWith('/audiobooks'));
  });

  it('routes a universal link to the book page', async () => {
    renderHook(() => useWidgetDeepLink());
    capturedHandler?.({ url: 'https://cadence.jpc.io/audiobook/hogfather-49614fe6' });
    await vi.waitFor(() => expect(pushMock).toHaveBeenCalledWith('/audiobook/hogfather-49614fe6'));
  });

  it('routes the cold-start launch URL once', async () => {
    getLaunchUrl.mockResolvedValue({ url: 'https://cadence.jpc.io/audiobook/circe-1234abcd' });
    renderHook(() => useWidgetDeepLink());
    await vi.waitFor(() => expect(pushMock).toHaveBeenCalledWith('/audiobook/circe-1234abcd'));
  });

  it('does not push the page the app is already on', async () => {
    location.pathname = '/audiobook/circe-1234abcd';
    renderHook(() => useWidgetDeepLink());
    capturedHandler?.({ url: 'https://cadence.jpc.io/audiobook/circe-1234abcd' });
    await new Promise((r) => setTimeout(r, 20));
    expect(pushMock).not.toHaveBeenCalled();
  });

  it('survives a launch-URL read that fails', async () => {
    getLaunchUrl.mockRejectedValue(new Error('not native'));
    renderHook(() => useWidgetDeepLink());
    await Promise.resolve();
    capturedHandler?.({ url: 'cadence://open?path=%2Fhome' });
    await vi.waitFor(() => expect(pushMock).toHaveBeenCalledWith('/home'));
  });

  it('ignores a malformed deep link', async () => {
    renderHook(() => useWidgetDeepLink());
    capturedHandler?.({ url: 'cadence://open?path=https://evil.com' });
    await new Promise((r) => setTimeout(r, 20));
    expect(pushMock).not.toHaveBeenCalled();
  });

  it('removes the listener on unmount and ignores a late launch URL', async () => {
    let resolveLaunch: (v: { url: string }) => void = () => undefined;
    getLaunchUrl.mockReturnValue(new Promise((r) => (resolveLaunch = r)));
    const { unmount } = renderHook(() => useWidgetDeepLink());
    unmount();
    resolveLaunch({ url: 'https://cadence.jpc.io/home' });
    await Promise.resolve();
    await Promise.resolve();
    expect(removeMock).toHaveBeenCalled();
    expect(pushMock).not.toHaveBeenCalled();
  });
});

describe('cadence://play (diagnostics hook)', () => {
  it('a link that waits for the session survives a re-render with a new playQueue identity', async () => {
    localStorage.setItem('cadence.diagnostics', 'on');
    session = null;
    sessionListener = null;
    // The OS hands over the launch URL once.
    getLaunchUrl.mockResolvedValueOnce({ url: 'cadence://play' }).mockResolvedValue(undefined);
    const { rerender } = renderHook(() => useWidgetDeepLink());
    await vi.waitFor(() => expect(sessionListener).not.toBeNull()); // the link is waiting
    playQueueMock = vi.fn(); // the player context re-rendered with a fresh function
    rerender();
    session = { token: 'tok' };
    const resumed = sessionListener as (() => void) | null;
    resumed?.();
    await vi.waitFor(() =>
      expect(playQueueMock).toHaveBeenCalledWith([expect.objectContaining({ Id: 't1' })], 0),
    );
    localStorage.removeItem('cadence.diagnostics');
  });

  it('plays one audiobook as its own queue when the link names a book', async () => {
    localStorage.setItem('cadence.diagnostics', 'on');
    getLaunchUrl.mockResolvedValue({ url: 'cadence://play?book=49614fe6d469235cfd595b6e31bd34da' });
    renderHook(() => useWidgetDeepLink());
    await vi.waitFor(() =>
      expect(playQueueMock).toHaveBeenCalledWith(
        [expect.objectContaining({ Name: 'Hogfather' })],
        0,
      ),
    );
    expect(getItemMock).toHaveBeenCalledWith('49614fe6d469235cfd595b6e31bd34da');
    expect(setPlayContextMock).toHaveBeenCalledWith(
      expect.objectContaining({ kind: 'audiobook', label: 'Hogfather', path: '/audiobooks' }),
    );
    expect(pushMock).not.toHaveBeenCalled();
    localStorage.removeItem('cadence.diagnostics');
  });

  it('plays liked songs only while diagnostics capture is on, and never routes', async () => {
    const { diagnosticsEnabled } = await import('../../lib/diagnostics/diagnosticsStore');
    localStorage.setItem('cadence.diagnostics', 'off');
    expect(diagnosticsEnabled()).toBe(false);
    getLaunchUrl.mockResolvedValue({ url: 'cadence://play' });
    renderHook(() => useWidgetDeepLink());
    await Promise.resolve();
    await Promise.resolve();
    expect(playQueueMock).not.toHaveBeenCalled();
    expect(pushMock).not.toHaveBeenCalled();

    localStorage.setItem('cadence.diagnostics', 'on');
    renderHook(() => useWidgetDeepLink());
    await vi.waitFor(() =>
      expect(playQueueMock).toHaveBeenCalledWith([expect.objectContaining({ Id: 't1' })], 0),
    );
    expect(pushMock).not.toHaveBeenCalled();
    localStorage.removeItem('cadence.diagnostics');
  });

  it('a simulator launch that asks for autoplay starts the liked songs (no URL needed)', async () => {
    localStorage.setItem('cadence.diagnostics', 'off');
    nativeAvailable = true;
    environment = { simulator: true, autoplay: true };
    playQueueMock.mockClear();
    getLaunchUrl.mockResolvedValue(undefined);
    renderHook(() => useWidgetDeepLink());
    await vi.waitFor(() => expect(playQueueMock).toHaveBeenCalled());
    nativeAvailable = false;
    localStorage.removeItem('cadence.diagnostics');
  });

  it('a simulator launch that asks for a sleep timer arms it through the engine', async () => {
    nativeAvailable = true;
    environment = { simulator: true, autoplay: false, sleepSeconds: 45 };
    armSleepMock.mockClear();
    getLaunchUrl.mockResolvedValue(undefined);
    const before = Date.now();
    renderHook(() => useWidgetDeepLink());
    await vi.waitFor(() => expect(armSleepMock).toHaveBeenCalled());
    const timer = armSleepMock.mock.calls[0][0] as { kind: string; endsAt: number };
    expect(timer.kind).toBe('minutes');
    expect(timer.endsAt).toBeGreaterThanOrEqual(before + 45_000);
    expect(playQueueMock).not.toHaveBeenCalled();
    nativeAvailable = false;
    environment = { simulator: false, autoplay: false };
  });

  it('a simulator launch that asks for an end-of-chapter timer arms one', async () => {
    nativeAvailable = true;
    environment = { simulator: true, autoplay: false, sleepChapter: true };
    armSleepMock.mockClear();
    getLaunchUrl.mockResolvedValue(undefined);
    renderHook(() => useWidgetDeepLink());
    await vi.waitFor(() => expect(armSleepMock).toHaveBeenCalled());
    expect((armSleepMock.mock.calls[0][0] as { kind: string }).kind).toBe('chapter');
    nativeAvailable = false;
    environment = { simulator: false, autoplay: false };
  });

  it('waits for the session before fetching the liked songs at a cold start', async () => {
    localStorage.setItem('cadence.diagnostics', 'on');
    session = null;
    favoriteSongs.mockClear();
    playQueueMock.mockClear();
    getLaunchUrl.mockResolvedValue({ url: 'cadence://play' });
    renderHook(() => useWidgetDeepLink());
    await Promise.resolve();
    await Promise.resolve();
    expect(favoriteSongs).not.toHaveBeenCalled();
    session = { token: 't' };
    sessionListener?.();
    await vi.waitFor(() => expect(playQueueMock).toHaveBeenCalled());
    localStorage.removeItem('cadence.diagnostics');
  });
});

describe('cadence://offline (diagnostics hook)', () => {
  it('sets the Offline mode preference only while diagnostics capture is on', async () => {
    const { readForceOffline, writeForceOffline } = await import('../settings/forceOfflineStore');
    writeForceOffline(false);
    localStorage.setItem('cadence.diagnostics', 'off');
    renderHook(() => useWidgetDeepLink());
    capturedHandler?.({ url: 'cadence://offline?on=1' });
    await new Promise((r) => setTimeout(r, 20));
    expect(readForceOffline()).toBe(false);
    localStorage.setItem('cadence.diagnostics', 'on');
    capturedHandler?.({ url: 'cadence://offline?on=1' });
    await vi.waitFor(() => expect(readForceOffline()).toBe(true));
    capturedHandler?.({ url: 'cadence://offline?on=0' });
    await vi.waitFor(() => expect(readForceOffline()).toBe(false));
    expect(pushMock).not.toHaveBeenCalled();
    localStorage.removeItem('cadence.diagnostics');
  });
});
