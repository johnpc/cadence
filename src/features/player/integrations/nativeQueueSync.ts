import { watch } from '../../../lib/store';
import { apiUrl, authHeaders } from '../../../lib/jellyfinConfig';
import { getSession, onSessionChange } from '../../../lib/sessionStore';
import { imageUrl } from '../../../lib/jellyfinStream';
import { log } from '../../../lib/diagnostics/diagnosticsStore';
import { forgetFavoriteWritten } from '../../../lib/favoriteGuard';
import { forgetProgressCleared, settleProgressCleared } from '../../../lib/progressGuard';
import { jellyfinReassert } from './playbackReporting';
import { isAudiobook } from '../../audiobook/isAudiobook';
import { artistLine } from '../playerFormat';
import { resolveTrackSrc } from '../startPlayback';
import type { QueueState } from '../queue';
import type {
  NativeAudioElement,
  NativeAudioPlugin,
  NativeQueueItem,
  NativeReport,
} from '../engine/nativeAudio';
import type { PlayerEngine } from '../engine/types';
import type { RepeatMode } from '../types';
import type { JellyfinItem } from '../../../lib/jellyfinTypes';

/** How many tracks ahead native gets (enough to outlast a long lock-screen
 * stretch; the web refreshes the window every time the queue moves). */
export const AHEAD = 3;

/** The tracks native needs to carry on by itself: one back, the current, and a
 * few ahead, in the engine's (already shuffled) order, honouring repeat. Pure. */
export function queueWindow(
  queue: QueueState,
  repeat: RepeatMode,
): { tracks: JellyfinItem[]; index: number } {
  const n = queue.tracks.length;
  if (!n) return { tracks: [], index: 0 };
  const current = queue.tracks[queue.index];
  if (repeat === 'one') return { tracks: [current, current, current], index: 0 };
  const tracks: JellyfinItem[] = [];
  const prev = queue.index - 1;
  if (prev >= 0) tracks.push(queue.tracks[prev]);
  else if (repeat === 'all' && n > 1) tracks.push(queue.tracks[n - 1]);
  const index = tracks.length;
  tracks.push(current);
  for (let step = 1; step <= AHEAD; step++) {
    const at = queue.index + step;
    if (at < n) tracks.push(queue.tracks[at]);
    else if (repeat === 'all' && n > 1) tracks.push(queue.tracks[at % n]);
    else break;
  }
  return { tracks, index };
}

async function toItem(t: JellyfinItem): Promise<NativeQueueItem> {
  return {
    id: t.Id,
    src: await resolveTrackSrc(t.Id),
    title: t.Name,
    artist: artistLine(t),
    album: t.Album ?? '',
    artUrl: imageUrl(t, 400),
    duration: t.RunTimeTicks ? t.RunTimeTicks / 10_000_000 : null,
    audiobook: isAudiobook(t),
  };
}

/** Native just got a report accepted. Jellyfin 12.4 writes its Start-time
 * snapshot of the item's user data back on every report, so a favorite written
 * meanwhile is re-asserted after each one (the web reporter does the same —
 * see favoriteGuard); after Stopped the last write wins and the entry is dropped.
 * Cleared book progress is likewise cleared again after Stopped (progressGuard). */
export function onNativeReport(
  { id, kind }: NativeReport,
  onStarted: () => void,
  reassert: (id: string) => Promise<void> = jellyfinReassert,
): Promise<void> {
  if (kind === 'start') {
    onStarted();
    forgetProgressCleared(id);
  }
  if (kind === 'stop') void settleProgressCleared(id);
  return reassert(id)
    .catch(() => undefined)
    .finally(() => {
      if (kind === 'stop') forgetFavoriteWritten(id);
    });
}

/**
 * Keep the native engine able to run alone: push the queue window whenever the
 * queue moves, hand it the Jellyfin reporting context (it reports Start /
 * Progress / Stopped itself on iOS), follow it when it advanced without us,
 * re-assert favorites around its reports, and re-sync the mirror when the app
 * comes back to the foreground.
 */
export function attachNativeQueueSync(
  engine: PlayerEngine,
  audio: NativeAudioElement,
  plugin: NativeAudioPlugin,
  onReported: () => void,
): () => void {
  let generation = 0;
  const pushQueue = (queue: QueueState, repeat: RepeatMode) => {
    const mine = ++generation;
    const { tracks, index } = queueWindow(queue, repeat);
    void Promise.all(tracks.map(toItem))
      .then((items) => {
        if (mine !== generation) return;
        return plugin.setQueue({ items, index });
      })
      .catch(() => undefined);
  };
  const offQueue = watch(
    engine.state,
    (s) => ({ queue: s.queue, repeat: s.repeat }),
    ({ queue, repeat }) => pushQueue(queue, repeat),
    { immediate: true, equals: (a, b) => a.queue === b.queue && a.repeat === b.repeat },
  );

  const pushReporting = () => {
    const session = getSession();
    void plugin
      .setReporting(
        session?.token
          ? { apiBase: apiUrl(''), headers: authHeaders(session.token), userId: session.userId }
          : {},
      )
      .catch(() => undefined);
  };
  pushReporting();
  const offSession = onSessionChange(pushReporting);

  audio.onTrackChange((src, id) => {
    const s = engine.state.get();
    const at = s.queue.tracks.findIndex((t) => (id ? t.Id === id : false));
    log('native-audio', 'native advanced on its own', { id: id ?? '?', found: String(at >= 0) });
    if (at >= 0 && at !== s.queue.index) engine.jumpTo(at);
  });

  const onVisible = () => {
    if (document.visibilityState === 'visible') void audio.resync();
  };
  document.addEventListener('visibilitychange', onVisible);

  const reported = plugin
    .addListener('reported', (r) => void onNativeReport(r, onReported))
    .catch(() => null);

  return () => {
    offQueue();
    offSession();
    document.removeEventListener('visibilitychange', onVisible);
    void reported.then((h) => h?.remove());
  };
}
