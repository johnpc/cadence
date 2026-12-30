import { audioStreamUrl, imageUrl } from '../../lib/jellyfinStream';
import { addToIndex, removeFromIndex, readIndex } from './downloadIndex';
import { Capacitor } from '@capacitor/core';
import { log } from '../../lib/diagnostics/diagnosticsStore';
import { loadBlobStore } from './blobStore';
import { streamDownload } from './streamDownload';
import { setProgress, clearProgress, getProgress, onProgressChange } from './downloadProgress';
import { emitDownloadsChange as emit, onDownloadsChange } from './downloadEmitter';
import { telemetry } from '../../lib/rum';
import type { JellyfinItem } from '../../lib/jellyfinTypes';

/**
 * Persistent offline audio. The track's bytes go to a platform-appropriate blob
 * store (Cache Storage on web, the app's Filesystem on native — see blobStore),
 * and its metadata to a localStorage index so the Downloads screen renders with
 * NO server round-trip. Listeners repaint on change (see downloadEmitter).
 */

export { onDownloadsChange };

/** Blob-store key for a track's CACHED COVER ART (distinct from its audio, which
 * is keyed by the bare id) so downloads show art offline too. */
const artKey = (id: string): string => `art:${id}`;

/** A local, playable URL for a downloaded track, or null if not downloaded. */
export async function localAudioUrl(id: string): Promise<string | null> {
  return (await loadBlobStore()).blobUrl(id);
}

/** A local URL for a downloaded track's CACHED cover art, or null if not cached.
 * Lets the Downloads screen (and any row for a downloaded track) show art fully
 * OFFLINE instead of a placeholder. */
export async function localArtUrl(id: string): Promise<string | null> {
  return (await loadBlobStore()).blobUrl(artKey(id));
}

/** Best-effort: fetch + cache the track's cover art so it shows offline. Never
 * throws — art is a nicety, so a failed art fetch must not fail the download. */
async function cacheArt(item: JellyfinItem): Promise<void> {
  const url = imageUrl(item, 200);
  if (!url) return;
  try {
    const res = await fetch(url);
    if (res.ok) await (await loadBlobStore()).putBlob(artKey(item.Id), await res.blob());
  } catch {
    /* offline art is optional; ignore */
  }
}

/** The native background transport, loaded on demand (iOS app only), once. */
let nativeModule: Promise<typeof import('./nativeDownloader')> | null = null;
const loadNative = () => (nativeModule ??= import('./nativeDownloader'));

/** Record a finished download: cache its art (best-effort), index it, clear
 * its progress, repaint. Shared by both transports and the launch reconcile. */
export async function finalizeDownloaded(item: JellyfinItem): Promise<void> {
  await cacheArt(item);
  addToIndex(item);
  clearProgress(item.Id);
  emit();
  telemetry.track('download_completed');
}

/** Fetch one track's audio into the store. On iOS the background URLSession does
 * it (nativeDownloader) — the file lands in place natively and the download
 * survives backgrounding; elsewhere the body streams into the blob store
 * (streamDownload). Either way memory stays flat. */
async function fetchOnce(item: JellyfinItem): Promise<void> {
  const url = audioStreamUrl(item.Id);
  if (Capacitor.isNativePlatform()) {
    const native = await loadNative();
    const useNative = native.nativeDownloadsAvailable();
    log('download', 'transport', { id: item.Id, native: String(useNative) });
    if (useNative) {
      log('download', 'native start', { id: item.Id, title: item.Name });
      try {
        await native.startNativeDownload(item, url);
      } catch (err) {
        log('download', 'native failed', { id: item.Id, error: String(err) });
        throw err;
      }
      log('download', 'native finished', { id: item.Id });
      await finalizeDownloaded(item);
      await native.settleNative(item.Id);
      return;
    }
  }
  const store = await loadBlobStore();
  await streamDownload(url, store, item.Id, (f) => setProgress(item.Id, f));
  await finalizeDownloaded(item);
}

/** Fetch the track's audio and store it for offline playback, then index its
 * metadata, publishing live 0..1 progress (see downloadProgress) that
 * badges/buttons reflect. Retries once on a transient failure — downloading a
 * whole album at once can drop the odd connection, and one blip shouldn't
 * permanently fail a track — but never after the user cancelled. Throws only
 * if both attempts fail. Progress is cleared on both success and final failure
 * so no stale % lingers. */
async function fetchAndStore(item: JellyfinItem): Promise<void> {
  let lastErr: unknown;
  setProgress(item.Id, 0);
  telemetry.track('download_started');
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      await fetchOnce(item);
      return;
    } catch (err) {
      lastErr = err;
      log('download', 'attempt failed', {
        id: item.Id,
        attempt: String(attempt),
        error: String(err),
      });
      if ((err as Error)?.name === 'DownloadCancelled') break;
    }
  }
  clearProgress(item.Id);
  throw lastErr instanceof Error ? lastErr : new Error('download failed');
}

/** In-flight downloads by track id: a second request for a track that is
 * already downloading joins the running one instead of fetching it twice. */
const inflight = new Map<string, Promise<void>>();

/** Register a download that is already running elsewhere (a native task that
 * outlived the previous launch) so `downloadTrack` joins it instead of starting
 * another. */
export function joinInflight(id: string, job: Promise<void>): void {
  inflight.set(
    id,
    job.finally(() => inflight.delete(id)),
  );
}

export function downloadTrack(item: JellyfinItem): Promise<void> {
  if (isDownloaded(item.Id)) return Promise.resolve();
  const running = inflight.get(item.Id);
  if (running) return running;
  const job = fetchAndStore(item).finally(() => inflight.delete(item.Id));
  inflight.set(item.Id, job);
  return job;
}

/** A track's ONE download state, derived from the shared stores (never kept per
 * button): in flight while it has live progress, else whether it's indexed. */
export type DownloadState = 'none' | 'downloading' | 'downloaded';

export function trackDownloadState(id: string): DownloadState {
  if (getProgress(id) !== undefined) return 'downloading';
  return isDownloaded(id) ? 'downloaded' : 'none';
}

/** Fires when any track's download state may have changed (index or progress). */
export function onDownloadStateChange(listener: () => void): () => void {
  const offIndex = onDownloadsChange(listener);
  const offProgress = onProgressChange(listener);
  return () => {
    offIndex();
    offProgress();
  };
}

/** Delete a downloaded track's bytes (audio + cached art) + index entry. A
 * download still running natively is cancelled first, so its file can't land
 * (and get indexed) after the user removed it. */
export async function removeDownload(id: string): Promise<void> {
  if (inflight.has(id) && Capacitor.isNativePlatform()) {
    await (await loadNative()).cancelNativeDownload(id);
  }
  const store = await loadBlobStore();
  await store.removeBlob(id);
  await store.removeBlob(artKey(id));
  removeFromIndex(id);
  emit();
}

/** Delete EVERY downloaded track (bytes + index). Removes blobs first (each is
 * best-effort inside the backend), then clears the index and emits once so the
 * UI updates a single time rather than per track. */
export async function removeAllDownloads(): Promise<void> {
  const store = await loadBlobStore();
  const ids = readIndex().map((t) => t.Id);
  await Promise.all(ids.flatMap((id) => [store.removeBlob(id), store.removeBlob(artKey(id))]));
  for (const id of ids) removeFromIndex(id);
  emit();
}

/** Whether a track id is in the downloaded index (sync, cheap). */
export function isDownloaded(id: string): boolean {
  return readIndex().some((t) => t.Id === id);
}
