import type { JellyfinItem } from '../../lib/jellyfinTypes';
import type { Rates } from './playbackPrefs';
import type { MediaKind } from './mediaKind';

/** Repeat mode: off, repeat the whole queue, or repeat the current track. */
export type RepeatMode = 'off' | 'all' | 'one';

/**
 * The sleep timer, as ONE explicit state (it used to be `number | 'track' |
 * null`, a value whose meaning changed with its type).
 *
 * - `off`      no timer.
 * - `minutes`  pause at `endsAt` (epoch ms), armed from a minute count.
 * - `chapter`  pause when the current chapter (or part / track, when there are
 *              no chapter markers) ends — `endsAt` is that moment on the wall
 *              clock, recomputed when the listener seeks or changes speed.
 *
 * Playback fades out over the last seconds before `endsAt`, then pauses.
 */
export type SleepTimer =
  { kind: 'off' } | { kind: 'minutes'; endsAt: number } | { kind: 'chapter'; endsAt: number };

/** Player state + actions exposed via PlayerContext. */
export interface PlayerContextValue {
  /** The track currently loaded, or null when nothing is playing. */
  current: JellyfinItem | null;
  isPlaying: boolean;
  /** True while playback is stalled buffering (drives the loading spinner). */
  waiting: boolean;
  /** The last attempt to play produced no audio and nothing is in flight: the
   * player shows a retry hint, and the next play is a fresh load. */
  playbackFailed: boolean;
  shuffle: boolean;
  repeat: RepeatMode;
  canNext: boolean;
  canPrev: boolean;
  /** The full queue and the current index (for the Up Next view). */
  queue: JellyfinItem[];
  queueIndex: number;
  /** Load a list of tracks and start playing at `startIndex`. */
  playQueue: (tracks: JellyfinItem[], startIndex?: number) => void;
  /** Play a list in shuffled order (turns shuffle on). */
  playShuffled: (tracks: JellyfinItem[]) => void;
  /** Queue a track to play right after the current one. */
  playNext: (track: JellyfinItem) => void;
  /** Append a track (or several) to the end of the queue. */
  addToQueue: (track: JellyfinItem | JellyfinItem[]) => void;
  /** Play/pause the current track. */
  toggle: () => void;
  next: () => void;
  prev: () => void;
  /** Jump to a specific index in the queue. */
  jumpTo: (index: number) => void;
  /** Remove the track at a given queue index. */
  removeFromQueue: (index: number) => void;
  /** Move a queued track from one index to another (keeps the playing track). */
  moveInQueue: (from: number, to: number) => void;
  /** Drop everything after the current track. */
  clearQueue: () => void;
  /** Terminate the session: stop the audio + empty the queue (mini-player hides). */
  stop: () => void;
  /** Seek to a position in seconds. */
  seek: (seconds: number) => void;
  toggleShuffle: () => void;
  /** Cycle repeat: off → all → one → off. */
  cycleRepeat: () => void;
  /** The sleep timer (see {@link SleepTimer}). */
  sleep: SleepTimer;
  /** Arm (or, with `{ kind: 'off' }`, cancel) the sleep timer. */
  armSleep: (timer: SleepTimer) => void;
  /** Push a running timer's deadline back by N minutes. */
  extendSleep: (minutes: number) => void;
  /** Playback volume, 0–1. */
  volume: number;
  setVolume: (volume: number) => void;
  /** The speed of what is playing now (1 = normal). */
  rate: number;
  /** Set the speed of what is playing now — its kind's speed. */
  setRate: (rate: number) => void;
  /** Each kind's remembered speed (music and audiobooks never share one). */
  rates: Rates;
  setRateFor: (kind: MediaKind, rate: number) => void;
}
