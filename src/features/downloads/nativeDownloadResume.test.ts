import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const native = vi.hoisted(() => ({
  available: vi.fn(() => true),
  pending: vi.fn(),
  settle: vi.fn(() => Promise.resolve()),
  outcomes: new Map<string, { resolve: () => void; reject: (e: Error) => void }>(),
}));
vi.mock('./nativeDownloader', () => ({
  nativeDownloadsAvailable: native.available,
  nativePending: native.pending,
  settleNative: native.settle,
  awaitNativeOutcome: (id: string) =>
    new Promise<void>((resolve, reject) => native.outcomes.set(id, { resolve, reject })),
}));
const store = vi.hoisted(() => ({
  finalize: vi.fn(() => Promise.resolve()),
  download: vi.fn(() => Promise.resolve()),
  isDownloaded: vi.fn((_id: string) => false),
  join: vi.fn(),
}));
vi.mock('./downloadStore', () => ({
  finalizeDownloaded: store.finalize,
  downloadTrack: store.download,
  isDownloaded: store.isDownloaded,
  joinInflight: store.join,
}));

import { resumeNativeDownloads, startNativeDownloadResume } from './nativeDownloadResume';
import { forgetPending, pendingItem, rememberPending } from './pendingDownloads';
import { getProgress, setProgress } from './downloadProgress';
import type { JellyfinItem } from '../../lib/jellyfinTypes';

const track = (Id: string): JellyfinItem => ({ Id, Name: Id, Type: 'Audio' });
const flush = () => new Promise((r) => setTimeout(r, 0));

describe('resumeNativeDownloads', () => {
  beforeEach(() => {
    native.outcomes.clear();
    native.pending.mockResolvedValue({ active: [], completed: [], failed: [] });
  });
  afterEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it('does nothing off native', async () => {
    native.available.mockReturnValueOnce(false);
    await resumeNativeDownloads();
    expect(native.pending).not.toHaveBeenCalled();
  });

  it('indexes downloads that finished while the app was away, then acks them', async () => {
    rememberPending(track('done'));
    native.pending.mockResolvedValue({ active: [], completed: ['done', 'orphan'], failed: [] });
    await resumeNativeDownloads();
    expect(store.finalize).toHaveBeenCalledTimes(1);
    expect(store.finalize).toHaveBeenCalledWith(expect.objectContaining({ Id: 'done' }));
    expect(native.settle).toHaveBeenCalledWith('done');
    expect(native.settle).toHaveBeenCalledWith('orphan'); // nothing to index, still acked
  });

  it('drops failures and clears their progress', async () => {
    setProgress('bad', 0.5);
    native.pending.mockResolvedValue({
      active: [],
      completed: [],
      failed: [{ id: 'bad', message: 'HTTP 500' }],
    });
    await resumeNativeDownloads();
    expect(getProgress('bad')).toBeUndefined();
    expect(native.settle).toHaveBeenCalledWith('bad');
  });

  it('re-attaches to tasks still running: shows progress, indexes when they land', async () => {
    rememberPending(track('run'));
    native.pending.mockResolvedValue({ active: ['run', 'unknown'], completed: [], failed: [] });
    await resumeNativeDownloads();
    expect(getProgress('run')).toBe(0);
    expect(store.join).toHaveBeenCalledWith('run', expect.any(Promise));
    expect(store.join).toHaveBeenCalledTimes(1); // 'unknown' has no metadata to index
    native.outcomes.get('run')?.resolve();
    await flush();
    expect(store.finalize).toHaveBeenCalledWith(expect.objectContaining({ Id: 'run' }));
    expect(native.settle).toHaveBeenCalledWith('run');
  });

  it('a running task that then fails is settled without indexing', async () => {
    rememberPending(track('run'));
    native.pending.mockResolvedValue({ active: ['run'], completed: [], failed: [] });
    await resumeNativeDownloads();
    native.outcomes.get('run')?.reject(new Error('HTTP 503'));
    await flush();
    expect(store.finalize).not.toHaveBeenCalled();
    expect(native.settle).toHaveBeenCalledWith('run');
  });

  it('restarts a remembered track the native side never heard of, or forgets it if already saved', async () => {
    rememberPending(track('lost'));
    rememberPending(track('saved'));
    store.isDownloaded.mockImplementation((id: string) => id === 'saved');
    await resumeNativeDownloads();
    expect(store.download).toHaveBeenCalledWith(expect.objectContaining({ Id: 'lost' }));
    expect(pendingItem('saved')).toBeUndefined();
    forgetPending('lost');
  });
});

describe('startNativeDownloadResume', () => {
  it('reconciles at once and again whenever the page becomes visible', async () => {
    const listeners = new Map<string, () => void>();
    const doc = {
      visibilityState: 'visible',
      addEventListener: (e: string, fn: () => void) => listeners.set(e, fn),
      removeEventListener: (e: string) => listeners.delete(e),
    } as unknown as Document;
    const stop = startNativeDownloadResume(doc);
    await flush();
    expect(native.pending).toHaveBeenCalledTimes(1);
    listeners.get('visibilitychange')?.();
    await flush();
    expect(native.pending).toHaveBeenCalledTimes(2);
    stop();
    expect(listeners.size).toBe(0);
  });
});
