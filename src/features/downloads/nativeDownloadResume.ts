import { clearProgress, setProgress } from './downloadProgress';
import {
  awaitNativeOutcome,
  nativeDownloadsAvailable,
  nativePending,
  settleNative,
} from './nativeDownloader';
import { forgetPending, pendingItem, readPending } from './pendingDownloads';
import { downloadTrack, finalizeDownloaded, isDownloaded, joinInflight } from './downloadStore';
import { adoptOrphanDownloadsOnDevice } from './orphanDownloads';
import { emitDownloadsChange } from './downloadEmitter';

/**
 * Reconcile the web layer with the native downloader at launch (and whenever
 * the app returns to the foreground): downloads that FINISHED while the app
 * was suspended or gone get indexed now, failures are dropped, tasks still
 * running are re-attached so rows show them downloading and the index is
 * written when they land, and a track remembered as pending that the native
 * side has never heard of (the app died before the task was created) is
 * started again. No-op off native.
 */
export async function resumeNativeDownloads(): Promise<void> {
  if (!nativeDownloadsAvailable()) return;
  const { active, completed, failed } = await nativePending();
  for (const id of completed) {
    const item = pendingItem(id);
    if (item) await finalizeDownloaded(item);
    await settleNative(id);
  }
  for (const { id } of failed) {
    clearProgress(id);
    await settleNative(id);
  }
  for (const id of active) {
    const item = pendingItem(id);
    if (!item) continue;
    setProgress(id, 0);
    joinInflight(
      id,
      awaitNativeOutcome(id).then(
        async () => {
          await finalizeDownloaded(item);
          await settleNative(id);
        },
        async () => {
          clearProgress(id);
          await settleNative(id);
        },
      ),
    );
  }
  const known = new Set([...active, ...completed, ...failed.map((f) => f.id)]);
  for (const item of readPending()) {
    if (known.has(item.Id)) continue;
    if (isDownloaded(item.Id)) forgetPending(item.Id);
    else void downloadTrack(item).catch(() => undefined);
  }
}

/** Run the reconciliation now and again each time the app comes back to the
 * foreground (a background wake-up may have finished downloads meanwhile). */
export function startNativeDownloadResume(doc: Document = document): () => void {
  const run = () =>
    void resumeNativeDownloads().then(() =>
      adoptOrphanDownloadsOnDevice().then((n) => {
        if (n > 0) emitDownloadsChange();
      }),
    );
  run();
  const onVisible = () => {
    if (doc.visibilityState === 'visible') run();
  };
  doc.addEventListener('visibilitychange', onVisible);
  return () => doc.removeEventListener('visibilitychange', onVisible);
}
