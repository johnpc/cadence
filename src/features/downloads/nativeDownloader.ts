import { Capacitor, registerPlugin } from '@capacitor/core';
import { setProgress } from './downloadProgress';
import { forgetPending, rememberPending } from './pendingDownloads';
import type { JellyfinItem } from '../../lib/jellyfinTypes';

/**
 * The iOS background downloader (ios/App/App/BackgroundDownloads.swift) as a
 * download transport. The native URLSession fetches the file straight into the
 * same `downloads/<id>.audio` the filesystem blob store reads — no audio bytes
 * cross the bridge — and keeps going while the app is in the background or
 * terminated. This module turns its events into one promise per track and
 * keeps each in-flight track's metadata on disk (pendingDownloads) so a file
 * that lands on a later launch can still be indexed (nativeDownloadResume).
 * Loaded lazily, on native only.
 */
export interface NativePending {
  active: string[];
  completed: string[];
  failed: { id: string; message: string }[];
}

interface BackgroundDownloadPlugin {
  start(options: { id: string; url: string }): Promise<void>;
  cancel(options: { id: string }): Promise<void>;
  pending(): Promise<NativePending>;
  ack(options: { id: string }): Promise<void>;
  addListener(
    event: 'progress',
    fn: (e: { id: string; fraction: number }) => void,
  ): Promise<unknown>;
  addListener(event: 'finished', fn: (e: { id: string }) => void): Promise<unknown>;
  addListener(event: 'failed', fn: (e: { id: string; message: string }) => void): Promise<unknown>;
}

const plugin = registerPlugin<BackgroundDownloadPlugin>('BackgroundDownload');

/** True in the iOS app (the plugin is registered natively there). */
export const nativeDownloadsAvailable = (): boolean =>
  Capacitor.isNativePlatform() && Capacitor.isPluginAvailable('BackgroundDownload');

/** A download the user cancelled (removed) — never retried. */
export class DownloadCancelled extends Error {
  constructor() {
    super('cancelled');
    this.name = 'DownloadCancelled';
  }
}

const waiters = new Map<string, { resolve: () => void; reject: (e: Error) => void }>();
let listening: Promise<void> | null = null;

function settle(id: string, error: Error | null): void {
  const w = waiters.get(id);
  if (!w) return; // an outcome nobody awaits here (reconciled from the ledger)
  waiters.delete(id);
  if (error) w.reject(error);
  else w.resolve();
}

/** Attach the three event listeners once per session. */
function listen(): Promise<void> {
  listening ??= Promise.all([
    plugin.addListener('progress', (e) => setProgress(e.id, e.fraction)),
    plugin.addListener('finished', (e) => settle(e.id, null)),
    plugin.addListener('failed', (e) =>
      settle(e.id, e.message === 'cancelled' ? new DownloadCancelled() : new Error(e.message)),
    ),
  ]).then(() => undefined);
  return listening;
}

/** Resolves/rejects with the native outcome for `id` (a task already running). */
export async function awaitNativeOutcome(id: string): Promise<void> {
  await listen();
  return new Promise<void>((resolve, reject) => waiters.set(id, { resolve, reject }));
}

/** Hand a track to the native downloader and wait for its outcome. Its
 * metadata is remembered until the caller `settleNative`s it. */
export async function startNativeDownload(item: JellyfinItem, url: string): Promise<void> {
  rememberPending(item);
  const outcome = awaitNativeOutcome(item.Id);
  try {
    await plugin.start({ id: item.Id, url });
  } catch (e) {
    waiters.delete(item.Id);
    forgetPending(item.Id);
    throw e;
  }
  return outcome;
}

/** The web layer has recorded the outcome (indexed or given up): forget the
 * pending metadata and let the native ledger drop it. Never throws. */
export async function settleNative(id: string): Promise<void> {
  forgetPending(id);
  await plugin.ack({ id }).catch(() => undefined);
}

export const cancelNativeDownload = (id: string): Promise<void> =>
  plugin.cancel({ id }).catch(() => undefined);

export const nativePending = (): Promise<NativePending> => plugin.pending();

/** Test-only. */
export function __resetNativeDownloader(): void {
  waiters.clear();
  listening = null;
}
