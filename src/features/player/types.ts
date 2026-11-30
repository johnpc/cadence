import type { JellyfinItem } from '../../lib/jellyfinTypes';
import type { Rates } from './playbackPrefs';
import type { MediaKind } from './mediaKind';

/** Repeat mode: off, repeat the whole queue, or repeat the current track. */
export type RepeatMode = 'off' | 'all' | 'one';

/** What the sleep timer is set to: a minute count, 'track' (stop when the
 * current song ends), or null (off). */
export type SleepMode = number | 'track' | null;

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
  /** The armed sleep timer: minutes, 'track' (stop at song end), or null. */
  sleepMode: SleepMode;
  /** Arm the sleep timer: N minutes, 'track', or null to cancel. */
  armSleep: (mode: SleepMode) => void;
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
