// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';

let session: { token: string } | null = { token: 'tok' };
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
const getFavoriteSongs = vi.fn((_limit: number) =>
  Promise.resolve([{ Id: 's1', Name: 'Song', Type: 'Audio' }]),
);
const getItem = vi.fn((id: string) =>
  Promise.resolve({ Id: id, Name: 'Hogfather', Type: 'AudioBook' }),
);
vi.mock('../../lib/jellyfinItems', () => ({
  getFavoriteSongs: (n: number) => getFavoriteSongs(n),
  getItem: (id: string) => getItem(id),
}));
const setPlayContext = vi.fn();
vi.mock('../player/playContext', () => ({ setPlayContext: (c: unknown) => setPlayContext(c) }));
vi.mock('../../lib/diagnostics/diagnosticsStore', () => ({ log: () => undefined }));
const downloadTrack = vi.fn((_item: unknown) => Promise.resolve());
vi.mock('../downloads/downloadStore', () => ({ downloadTrack: (i: unknown) => downloadTrack(i) }));

import { startFromPlayLink } from './playLink';

const flush = () => new Promise((r) => setTimeout(r, 0));

describe('startFromPlayLink', () => {
  beforeEach(() => {
    session = { token: 'tok' };
    sessionListener = null;
    vi.clearAllMocks();
  });

  it('plays the liked songs as a queue', async () => {
    const playQueue = vi.fn();
    startFromPlayLink('cadence://play', playQueue, () => true);
    await flush();
    expect(getFavoriteSongs).toHaveBeenCalledWith(50);
    expect(playQueue).toHaveBeenCalledWith([expect.objectContaining({ Id: 's1' })], 0);
    expect(setPlayContext).not.toHaveBeenCalled();
  });

  it('plays one audiobook with the audiobook play context', async () => {
    const playQueue = vi.fn();
    startFromPlayLink(
      'cadence://play?book=49614fe6d469235cfd595b6e31bd34da',
      playQueue,
      () => true,
    );
    await flush();
    expect(getItem).toHaveBeenCalledWith('49614fe6d469235cfd595b6e31bd34da');
    expect(setPlayContext).toHaveBeenCalledWith(
      expect.objectContaining({ kind: 'audiobook', label: 'Hogfather', path: '/audiobooks' }),
    );
    expect(playQueue).toHaveBeenCalledWith([expect.objectContaining({ Name: 'Hogfather' })], 0);
  });

  it('downloads one item instead of playing it for a download link', async () => {
    const playQueue = vi.fn();
    startFromPlayLink(
      'cadence://download?book=49614fe6d469235cfd595b6e31bd34da',
      playQueue,
      () => true,
    );
    await flush();
    expect(downloadTrack).toHaveBeenCalledWith(expect.objectContaining({ Name: 'Hogfather' }));
    expect(playQueue).not.toHaveBeenCalled();
    expect(setPlayContext).not.toHaveBeenCalled();
  });

  it('waits for a session token at a cold start, ignoring a change without one', async () => {
    session = null;
    const playQueue = vi.fn();
    startFromPlayLink('cadence://play', playQueue, () => true);
    await flush();
    expect(getFavoriteSongs).not.toHaveBeenCalled();
    sessionListener?.(); // still signed out
    await flush();
    expect(getFavoriteSongs).not.toHaveBeenCalled();
    session = { token: 'tok' };
    sessionListener?.();
    await flush();
    expect(playQueue).toHaveBeenCalledTimes(1);
    expect(sessionListener).toBeNull(); // unsubscribed after the first token
  });

  it('does nothing once the caller has gone away or there is nothing to play', async () => {
    session = null;
    const playQueue = vi.fn();
    startFromPlayLink('cadence://play', playQueue, () => false);
    session = { token: 'tok' };
    sessionListener?.();
    await flush();
    expect(getFavoriteSongs).not.toHaveBeenCalled();
    getFavoriteSongs.mockResolvedValueOnce([]);
    startFromPlayLink('cadence://play', playQueue, () => true);
    await flush();
    expect(playQueue).not.toHaveBeenCalled();
  });
});
