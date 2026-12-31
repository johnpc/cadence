/**
 * The engine's decisions, as pure functions of its state — every branch of the
 * player's behaviour lives here and is tested without an element, a DOM or a
 * timer. The engine only performs the effect each decision names.
 */
import { hasNext, type QueueState } from '../queue';
import type { PlayerState, TransportStatus } from './types';
import type { RepeatMode, SleepTimer } from '../types';
import { SLEEP_FADE_SECONDS } from './sleepTimer';

/** What the UI shows as "playing": local audio running (even while buffering),
 * or the TV playing during a cast. */
export function isPlayingState(s: Pick<PlayerState, 'status'>): boolean {
  return s.status === 'playing' || s.status === 'buffering' || s.status === 'casting';
}

/** A TV receiver owns the transport (playing or paused). */
export function isCasting(status: TransportStatus): boolean {
  return status === 'casting' || status === 'casting-paused';
}

/** Next/skip has somewhere to go: a later track, or a wrap under repeat-all. */
export function canAdvance(queue: QueueState, repeat: RepeatMode): boolean {
  return hasNext(queue) || (repeat === 'all' && queue.tracks.length > 1);
}

/** The element events that move the transport. `resumed` = `playing` or `canplay`. */
export type ElementEvent = 'play' | 'pause' | 'waiting' | 'resumed';

/** The transport after an element event. A cast owns the transport until it ends,
 * so element events never move it out of `casting`. */
export function nextStatus(
  current: TransportStatus,
  event: ElementEvent,
  element: { paused: boolean; hasTrack: boolean },
): TransportStatus {
  if (isCasting(current)) return current;
  if (event === 'play') return 'playing';
  if (event === 'pause') return element.hasTrack ? 'paused' : 'idle';
  if (event === 'waiting') return element.paused ? current : 'buffering';
  if (current !== 'buffering') return current;
  return element.paused ? 'paused' : 'playing';
}

/** The queue index of the next track `playable` accepts after the current one
 * (wrapping only under repeat-all), or null when none ahead can play. */
export function nextPlayableIndex(
  queue: QueueState,
  wrap: boolean,
  playable: (id: string) => boolean,
): number | null {
  const n = queue.tracks.length;
  const steps = wrap ? n - 1 : n - 1 - queue.index;
  for (let step = 1; step <= steps; step++) {
    const at = (queue.index + step) % n;
    if (playable(queue.tracks[at].Id)) return at;
  }
  return null;
}

/** The native engine waits this long for the web before advancing itself
 * (NativeAudioEngine.advanceGrace); the end-of-file sleep window includes it. */
export const ADVANCE_GRACE_MS = 1500;

/** A file ending now, with this timer armed, is the moment to sleep: an
 * end-of-chapter timer always; a minute timer whose deadline is within the fade
 * plus the advance grace. */
export function sleepEndsHere(timer: SleepTimer, now: number): boolean {
  if (timer.kind === 'off') return false;
  if (timer.kind === 'chapter') return true;
  return timer.endsAt - now <= SLEEP_FADE_SECONDS * 1000 + ADVANCE_GRACE_MS;
}

/** What a natural end of track does. */
export type EndedAction = 'sleep' | 'replay' | 'end' | 'advance';

export function endedAction(
  s: Pick<PlayerState, 'sleep' | 'repeat' | 'queue'>,
  now: number = Date.now(),
): EndedAction {
  // "Sleep at the end of this chapter/part": its natural end pauses and disarms
  // instead of advancing (the timer's fade normally lands first; this is the
  // backstop when the file ends before the deadline). A minute timer about to
  // fade does the same — a few seconds of the next track before silence is
  // worse than silence at the boundary. The native engine makes the same call
  // (SleepFadePolicy.endedAction) so the two agree while the web is suspended.
  if (sleepEndsHere(s.sleep, now)) return 'sleep';
  if (s.repeat === 'one') return 'replay';
  // Nothing follows (repeat off, no next — Autoplay radio would have appended by
  // now): say so rather than leave playback looking frozen.
  if (s.repeat === 'off' && !hasNext(s.queue)) return 'end';
  return 'advance';
}

/**
 * What a load error (or a stall that outlived the watchdog) does.
 *
 * `retry` reloads the same src; `hard-retry` additionally throws the element
 * away first (`removeAttribute('src')` + `load()`), which is the only thing
 * that revives an element iOS has killed.
 */
export type ErrorAction = 'silent' | 'retry' | 'transcode' | 'hard-retry' | 'skip' | 'give-up';

export function errorAction(input: {
  /** Has playback really started this session? */
  started: boolean;
  /** Reloads already spent on this track. */
  attempts: number;
  /** Is there somewhere to skip to? */
  canSkip: boolean;
  /** Is there a server transcode of this stream still untried? */
  canTranscode?: boolean;
  maxRetries?: number;
}): ErrorAction {
  // A restored track erroring before the user pressed play is the launch race
  // (its URL was built before the session landed) — the session-ready load
  // fixes it. No toast, no skip.
  if (!input.started) return 'silent';
  // Reload the same track first: the usual cause is transient, and the user
  // keeps their place (the position rides a pending seek across the reload).
  const retries = input.maxRetries ?? 1;
  if (input.attempts < retries) return 'retry';
  // The direct stream failed again on this device: before blaming the element
  // or skipping, try the server's segmented transcode — short independent
  // requests survive a network that breaks one long ranged download.
  const spent = retries + (input.canTranscode ? 1 : 0);
  if (input.canTranscode && input.attempts < spent) return 'transcode';
  // Nothing to skip to (a single-track queue — e.g. an audiobook): before
  // admitting defeat, suspect the ELEMENT rather than the stream and load the
  // track from scratch once. Skipping, where possible, is still the better
  // answer than making the listener wait through another load.
  if (!input.canSkip && input.attempts < spent + 1) return 'hard-retry';
  return input.canSkip ? 'skip' : 'give-up';
}
