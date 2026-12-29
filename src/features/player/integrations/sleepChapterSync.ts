import { watch } from '../../../lib/store';
import { currentTrack } from '../queue';
import { fetchChapters } from '../../audiobook/audiobookApi';
import { isAudiobook } from '../../audiobook/isAudiobook';
import { chapterDeadline, chapterTimer, sameTimer } from '../engine/sleepTimer';
import { chapterEndSeconds } from '../sleepChapterEnd';
import type { AudiobookChapter } from '../../audiobook/audiobookTypes';
import type { PlayerEngine } from '../engine/types';

/** A deadline this far from the armed one (ms) means the listener seeked,
 * changed speed or moved to another part: re-arm. Smaller drift is the clock
 * and the element disagreeing by a tick — leave it. */
export const REARM_TOLERANCE_MS = 1500;

/**
 * Keeps an end-of-chapter sleep timer honest. The engine only knows a moment on
 * the wall clock; the chapter markers, the playhead and the speed are known
 * here — so while a `chapter` timer is armed, every progress tick recomputes
 * when the current chapter (or part, or song) really ends and re-arms the
 * engine when that moved. Chapter markers are fetched once per track, only for
 * audiobooks, only while a chapter timer is armed. Its own lazy chunk (entry
 * budget); attached like every other subscriber.
 */
export function attachSleepChapterSync(
  engine: Pick<PlayerEngine, 'state' | 'progress' | 'armSleep'>,
  deps: {
    chapters?: (itemId: string) => Promise<AudiobookChapter[]>;
    now?: () => number;
  } = {},
): () => void {
  const load = deps.chapters ?? fetchChapters;
  const now = deps.now ?? Date.now;
  const known = new Map<string, AudiobookChapter[]>();
  const loading = new Set<string>();
  let offProgress: (() => void) | null = null;
  let alive = true;

  const check = () => {
    const s = engine.state.get();
    const timer = s.sleep;
    const track = currentTrack(s.queue);
    if (timer.kind !== 'chapter' || !track) return;
    const chapters = known.get(track.Id);
    if (!chapters) return void ensureChapters(track.Id);
    const { position, duration } = engine.progress.get();
    const endsAt = chapterDeadline({
      position,
      chapterEnd: chapterEndSeconds(chapters, position, duration),
      rate: s.rate,
      now: now(),
    });
    const next = chapterTimer(endsAt);
    if (next.kind === 'off' || sameTimer(next, timer, REARM_TOLERANCE_MS)) return;
    engine.armSleep(next);
  };

  const ensureChapters = async (itemId: string) => {
    if (known.has(itemId) || loading.has(itemId)) return;
    loading.add(itemId);
    const track = currentTrack(engine.state.get().queue);
    // A song has no markers; a fetch that fails means "no markers" too (the
    // part / song end still bounds the timer).
    const list = isAudiobook(track) ? await load(itemId).catch(() => []) : [];
    loading.delete(itemId);
    if (!alive) return;
    known.set(itemId, list);
    check();
  };

  const offState = watch(
    engine.state,
    (s) => ({ armed: s.sleep.kind === 'chapter', id: currentTrack(s.queue)?.Id, rate: s.rate }),
    (next) => {
      if (!next.armed) {
        offProgress?.();
        offProgress = null;
        return;
      }
      offProgress ??= engine.progress.subscribe(check);
      check();
    },
    {
      immediate: true,
      equals: (a, b) => a.armed === b.armed && a.id === b.id && a.rate === b.rate,
    },
  );
  return () => {
    alive = false;
    offState();
    offProgress?.();
  };
}
