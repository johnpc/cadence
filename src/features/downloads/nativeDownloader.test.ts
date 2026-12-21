import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const fake = vi.hoisted(() => {
  const listeners = new Map<string, (e: unknown) => void>();
  return {
    listeners,
    isNative: vi.fn(() => true),
    isAvailable: vi.fn(() => true),
    start: vi.fn(() => Promise.resolve()),
    cancel: vi.fn(() => Promise.resolve()),
    pending: vi.fn(() => Promise.resolve({ active: [], completed: [], failed: [] })),
    ack: vi.fn(() => Promise.resolve()),
    addListener: vi.fn((event: string, fn: (e: unknown) => void) => {
      listeners.set(event, fn);
      return Promise.resolve({ remove: () => Promise.resolve() });
    }),
    emit: (event: string, payload: unknown) => listeners.get(event)?.(payload),
  };
});
vi.mock('@capacitor/core', () => ({
  Capacitor: { isNativePlatform: fake.isNative, isPluginAvailable: fake.isAvailable },
  registerPlugin: () => ({
    start: fake.start,
    cancel: fake.cancel,
    pending: fake.pending,
    ack: fake.ack,
    addListener: fake.addListener,
  }),
}));

import {
  __resetNativeDownloader,
  awaitNativeOutcome,
  cancelNativeDownload,
  nativeDownloadsAvailable,
  settleNative,
  startNativeDownload,
} from './nativeDownloader';
import { getProgress } from './downloadProgress';
import { pendingItem } from './pendingDownloads';
import type { JellyfinItem } from '../../lib/jellyfinTypes';

const track: JellyfinItem = { Id: 't1', Name: 'One', Type: 'Audio' };
const flush = () => new Promise((r) => setTimeout(r, 0));

describe('nativeDownloader', () => {
  beforeEach(() => {
    __resetNativeDownloader();
    fake.listeners.clear();
  });
  afterEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it('is available only in the native app with the plugin registered', () => {
    expect(nativeDownloadsAvailable()).toBe(true);
    fake.isAvailable.mockReturnValueOnce(false);
    expect(nativeDownloadsAvailable()).toBe(false);
  });

  it('starts the native task, remembers the track, relays progress and resolves on finished', async () => {
    const outcome = startNativeDownload(track, 'https://jf/Audio/t1');
    await flush();
    expect(fake.start).toHaveBeenCalledWith({ id: 't1', url: 'https://jf/Audio/t1' });
    expect(pendingItem('t1')?.Name).toBe('One');
    expect(fake.addListener).toHaveBeenCalledTimes(3); // once per event, once per session
    fake.emit('progress', { id: 't1', fraction: 0.4 });
    expect(getProgress('t1')).toBe(0.4);
    fake.emit('finished', { id: 'other' }); // not ours: ignored
    fake.emit('finished', { id: 't1' });
    await expect(outcome).resolves.toBeUndefined();
    // The metadata stays until the caller settles (the index must be written first).
    expect(pendingItem('t1')).toBeDefined();
    await settleNative('t1');
    expect(pendingItem('t1')).toBeUndefined();
    expect(fake.ack).toHaveBeenCalledWith({ id: 't1' });
  });

  it('rejects on failed, with a DownloadCancelled for a cancelled task', async () => {
    const a = startNativeDownload(track, 'u');
    await flush();
    fake.emit('failed', { id: 't1', message: 'HTTP 404' });
    await expect(a).rejects.toThrow('HTTP 404');

    const b = startNativeDownload(track, 'u');
    await flush();
    fake.emit('failed', { id: 't1', message: 'cancelled' });
    await expect(b).rejects.toMatchObject({ name: 'DownloadCancelled' });
  });

  it('forgets the track when the native side refuses to start', async () => {
    fake.start.mockRejectedValueOnce(new Error('url is required'));
    await expect(startNativeDownload(track, '')).rejects.toThrow('url is required');
    expect(pendingItem('t1')).toBeUndefined();
  });

  it('awaitNativeOutcome attaches to a task already running; cancel and ack never throw', async () => {
    const outcome = awaitNativeOutcome('t9');
    await flush();
    fake.emit('finished', { id: 't9' });
    await expect(outcome).resolves.toBeUndefined();
    fake.cancel.mockRejectedValueOnce(new Error('gone'));
    await expect(cancelNativeDownload('t9')).resolves.toBeUndefined();
    fake.ack.mockRejectedValueOnce(new Error('gone'));
    await expect(settleNative('t9')).resolves.toBeUndefined();
  });
});
