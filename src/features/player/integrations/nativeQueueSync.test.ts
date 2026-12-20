import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { startQueue } from '../queue';
import { startedEngine, track } from '../../../test/engineHarness';
import type { NativeAudioElement, NativeAudioPlugin } from '../engine/nativeAudio';

vi.mock('../startPlayback', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../startPlayback')>()),
  resolveTrackSrc: (id: string) => `https://jf/Audio/${id}/universal`,
}));
const session = { token: 'tok', userId: 'u1' } as { token: string; userId: string } | null;
let sessionListener: (() => void) | null = null;
vi.mock('../../../lib/sessionStore', () => ({
  getSession: () => session,
  onSessionChange: (l: () => void) => {
    sessionListener = l;
    return () => {
      sessionListener = null;
    };
  },
}));
vi.mock('../../../lib/jellyfinConfig', () => ({
  apiUrl: (p: string) => `https://jf.test${p}`,
  authHeaders: (t: string) => ({ Authorization: `MediaBrowser Token="${t}"` }),
}));

import { attachNativeQueueSync, queueWindow } from './nativeQueueSync';

const flush = () => new Promise((r) => setTimeout(r, 0));

describe('queueWindow', () => {
  const q = (ids: string[], index: number) =>
    startQueue(
      ids.map((id) => track(id)),
      index,
    );
  it('one back, the current, three ahead', () => {
    const w = queueWindow(q(['a', 'b', 'c', 'd', 'e', 'f'], 2), 'off');
    expect(w.tracks.map((t) => t.Id)).toEqual(['b', 'c', 'd', 'e', 'f']);
    expect(w.index).toBe(1);
  });
  it('stops at the ends with repeat off, wraps with repeat all', () => {
    expect(queueWindow(q(['a', 'b'], 0), 'off').tracks.map((t) => t.Id)).toEqual(['a', 'b']);
    expect(queueWindow(q(['a', 'b', 'c'], 2), 'all').tracks.map((t) => t.Id)).toEqual([
      'b',
      'c',
      'a',
      'b',
      'c',
    ]);
    expect(queueWindow(q(['a', 'b', 'c'], 0), 'all').tracks.map((t) => t.Id)).toEqual([
      'c',
      'a',
      'b',
      'c',
      'a',
    ]);
  });
  it('repeat one keeps handing native the same track; an empty queue is empty', () => {
    expect(queueWindow(q(['a', 'b'], 1), 'one').tracks.map((t) => t.Id)).toEqual(['b', 'b', 'b']);
    expect(queueWindow(startQueue([], 0), 'off')).toEqual({ tracks: [], index: 0 });
  });
});

describe('attachNativeQueueSync', () => {
  const calls: Array<[string, unknown]> = [];
  let reported: (() => void) | null = null;
  const plugin = {
    setQueue: (o: unknown) => {
      calls.push(['setQueue', o]);
      return Promise.resolve();
    },
    setReporting: (o: unknown) => {
      calls.push(['setReporting', o]);
      return Promise.resolve();
    },
    addListener: (event: string, cb: () => void) => {
      if (event === 'reported') reported = cb;
      return Promise.resolve({ remove: () => Promise.resolve() });
    },
  } as unknown as NativeAudioPlugin;
  let onTrackChange: ((src: string, id: string | undefined) => void) | null = null;
  const resync = vi.fn(() => Promise.resolve());
  const audio = {
    onTrackChange: (cb: (src: string, id: string | undefined) => void) => {
      onTrackChange = cb;
    },
    resync,
  } as unknown as NativeAudioElement;

  beforeEach(() => {
    calls.length = 0;
    reported = null;
    onTrackChange = null;
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('pushes the queue window and the reporting context, follows native, re-syncs on foreground', async () => {
    const { engine } = startedEngine();
    const onReported = vi.fn();
    const off = attachNativeQueueSync(engine, audio, plugin, onReported);
    await flush();
    expect(calls.find(([n]) => n === 'setReporting')?.[1]).toEqual({
      apiBase: 'https://jf.test',
      headers: { Authorization: 'MediaBrowser Token="tok"' },
      userId: 'u1',
    });

    engine.playQueue(
      [track('a'), track('b', { Album: 'Al', RunTimeTicks: 2_000_000_000 }), track('c')],
      0,
    );
    await flush();
    const pushed = calls.filter(([n]) => n === 'setQueue').at(-1)?.[1] as {
      items: Array<{ id: string; src: string; album: string; duration: number | null }>;
      index: number;
    };
    expect(pushed.index).toBe(0);
    expect(pushed.items.map((i) => i.id)).toEqual(['a', 'b', 'c']);
    expect(pushed.items[1]).toMatchObject({
      src: 'https://jf/Audio/b/universal',
      album: 'Al',
      duration: 200,
    });

    // Native advanced to c by itself: the queue follows (no reload — the mirror handles that).
    onTrackChange?.('https://jf/Audio/c/universal', 'c');
    expect(engine.state.get().queue.index).toBe(2);

    reported?.();
    expect(onReported).toHaveBeenCalledTimes(1);

    Object.defineProperty(document, 'visibilityState', {
      get: () => 'visible',
      configurable: true,
    });
    document.dispatchEvent(new Event('visibilitychange'));
    expect(resync).toHaveBeenCalledTimes(1);

    sessionListener?.();
    expect(calls.filter(([n]) => n === 'setReporting')).toHaveLength(2);
    off();
  });
});
