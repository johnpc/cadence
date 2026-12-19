import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../lib/jellyfinStream', () => ({
  audioStreamUrl: (id: string) => `https://jf.test/Audio/${id}/universal`,
  imageUrl: () => null, // no art fetch in these tests
}));
vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => true } }));
const native = vi.hoisted(() => ({
  available: vi.fn(() => true),
  start: vi.fn(() => Promise.resolve()),
  settle: vi.fn(() => Promise.resolve()),
  cancel: vi.fn(() => Promise.resolve()),
}));
vi.mock('./nativeDownloader', () => ({
  nativeDownloadsAvailable: native.available,
  startNativeDownload: native.start,
  settleNative: native.settle,
  cancelNativeDownload: native.cancel,
}));
const blobs = vi.hoisted(() => ({
  openSink: vi.fn(),
  removeBlob: vi.fn(() => Promise.resolve()),
  blobUrl: vi.fn(() => Promise.resolve(null)),
  putBlob: vi.fn(),
}));
vi.mock('./blobStore', () => ({ loadBlobStore: () => Promise.resolve(blobs) }));

import { downloadTrack, isDownloaded, removeDownload, trackDownloadState } from './downloadStore';
import type { JellyfinItem } from '../../lib/jellyfinTypes';

const track = (Id: string): JellyfinItem => ({ Id, Name: Id, Type: 'Audio' });

describe('downloadStore on iOS (native transport)', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn());
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
    localStorage.clear();
  });

  it('hands the track to the native downloader, indexes it when it lands, then settles', async () => {
    await downloadTrack(track('a'));
    expect(native.start).toHaveBeenCalledWith(
      expect.objectContaining({ Id: 'a' }),
      'https://jf.test/Audio/a/universal',
    );
    expect(blobs.openSink).not.toHaveBeenCalled(); // no bytes through the web layer
    expect(isDownloaded('a')).toBe(true);
    expect(native.settle).toHaveBeenCalledWith('a');
    expect(trackDownloadState('a')).toBe('downloaded');
  });

  it('retries once on a native failure, but never after a cancel', async () => {
    native.start.mockRejectedValueOnce(new Error('HTTP 503'));
    await downloadTrack(track('b'));
    expect(native.start).toHaveBeenCalledTimes(2);
    expect(isDownloaded('b')).toBe(true);

    const cancelled = Object.assign(new Error('cancelled'), { name: 'DownloadCancelled' });
    native.start.mockRejectedValueOnce(cancelled);
    await expect(downloadTrack(track('c'))).rejects.toThrow('cancelled');
    expect(native.start).toHaveBeenCalledTimes(3); // no retry
    expect(isDownloaded('c')).toBe(false);
  });

  it('falls back to the web stream when the plugin is not registered', async () => {
    native.available.mockReturnValueOnce(false);
    const sink = { write: vi.fn(), commit: vi.fn(), abort: vi.fn() };
    blobs.openSink.mockReturnValueOnce(sink);
    vi.mocked(fetch).mockResolvedValueOnce(new Response('bytes', { status: 200 }));
    await downloadTrack(track('w'));
    expect(sink.commit).toHaveBeenCalled();
    expect(native.start).not.toHaveBeenCalled();
  });

  it('removing a track that is still downloading cancels the native task first', async () => {
    let finish: () => void = () => {};
    native.start.mockReturnValueOnce(new Promise<void>((r) => (finish = r)));
    const job = downloadTrack(track('d'));
    await removeDownload('d');
    expect(native.cancel).toHaveBeenCalledWith('d');
    finish();
    await job;
  });
});
