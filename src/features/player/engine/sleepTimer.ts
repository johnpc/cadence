import type { SleepTimer } from '../types';

/**
 * The sleep timer's arithmetic, pure: how a timer is built, extended and read
 * against a wall clock, and how the fade-out before the deadline shapes the
 * volume. The scheduler (sleepScheduler.ts) and the native engine both apply
 * these numbers; nothing here touches an element or a timer.
 */

/** Playback fades out over this long before the deadline, then pauses. */
export const SLEEP_FADE_SECONDS = 10;

/** The minute presets the sleep sheet offers. */
export const SLEEP_MINUTE_PRESETS = [5, 15, 30, 45, 60] as const;

/** How much "+15 min" adds. */
export const SLEEP_EXTEND_MINUTES = 15;

export const SLEEP_OFF: SleepTimer = { kind: 'off' };

declare global {
  interface Window {
    /** Acceptance-test seam (dev server only): how many ms one sleep-timer
     * "minute" lasts, so a scenario can watch a 5-minute timer fade and pause
     * in 20 s. Production builds never read it. */
    __CADENCE_SLEEP_MINUTE_MS?: number;
  }
}

/** One sleep-timer minute in ms: 60 000, except under the dev server when the
 * acceptance suite has shortened it (see the global above). */
export function sleepMinuteMs(): number {
  if (import.meta.env.DEV && typeof window !== 'undefined') {
    const v = window.__CADENCE_SLEEP_MINUTE_MS;
    if (typeof v === 'number' && Number.isFinite(v) && v > 0) return v;
  }
  return 60_000;
}

/** A minute timer from now; a count ≤ 0 (or junk) is "off". */
export function minutesTimer(minutes: number, now: number): SleepTimer {
  if (!Number.isFinite(minutes) || minutes <= 0) return SLEEP_OFF;
  return { kind: 'minutes', endsAt: now + minutes * sleepMinuteMs() };
}

/** A chapter timer for a deadline on the wall clock (see chapterDeadline). */
export function chapterTimer(endsAt: number): SleepTimer {
  return Number.isFinite(endsAt) && endsAt > 0 ? { kind: 'chapter', endsAt } : SLEEP_OFF;
}

/**
 * When the current chapter ends on the wall clock: the seconds left in it at
 * the playback speed, from now. `chapterEnd` and `position` are seconds into
 * the current file. An unknown end (0 / NaN) gives no deadline.
 */
export function chapterDeadline(o: {
  position: number;
  chapterEnd: number;
  rate: number;
  now: number;
}): number {
  if (!Number.isFinite(o.chapterEnd) || o.chapterEnd <= 0) return Number.NaN;
  const rate = Number.isFinite(o.rate) && o.rate > 0 ? o.rate : 1;
  const left = Math.max(0, o.chapterEnd - Math.max(0, o.position));
  return o.now + (left / rate) * 1000;
}

/** Push a running timer back by `minutes` (from its deadline, or from now once
 * that has passed). An extended chapter timer becomes a minute timer — the
 * chapter is no longer what ends it. Off stays off. */
export function extendTimer(timer: SleepTimer, minutes: number, now: number): SleepTimer {
  if (timer.kind === 'off' || !Number.isFinite(minutes) || minutes <= 0) return timer;
  return { kind: 'minutes', endsAt: Math.max(timer.endsAt, now) + minutes * sleepMinuteMs() };
}

/** Milliseconds until the deadline (0 once past; 0 when off). */
export function remainingMs(timer: SleepTimer, now: number): number {
  return timer.kind === 'off' ? 0 : Math.max(0, timer.endsAt - now);
}

/** The deadline has arrived (or passed). False when off. */
export function sleepDue(timer: SleepTimer, now: number): boolean {
  return timer.kind !== 'off' && now >= timer.endsAt;
}

/**
 * Where a running timer is: `waiting` (long before the deadline), `fading`
 * (inside the last `fadeSeconds`), or `due`. `off` when there is no timer.
 */
export type SleepPhase = 'off' | 'waiting' | 'fading' | 'due';

export function sleepPhase(
  timer: SleepTimer,
  now: number,
  fadeSeconds = SLEEP_FADE_SECONDS,
): SleepPhase {
  if (timer.kind === 'off') return 'off';
  const left = timer.endsAt - now;
  if (left <= 0) return 'due';
  return left <= fadeSeconds * 1000 ? 'fading' : 'waiting';
}

/** The fraction of the listener's volume to play at, `remaining` ms before the
 * deadline: 1 outside the fade, falling linearly to 0 at the deadline. */
export function fadeFactor(remaining: number, fadeSeconds = SLEEP_FADE_SECONDS): number {
  const fadeMs = fadeSeconds * 1000;
  if (fadeMs <= 0 || remaining >= fadeMs) return 1;
  return Math.max(0, Math.min(1, remaining / fadeMs));
}

/** A saved timer is only worth restoring while its deadline is still ahead. */
export function restoreTimer(timer: SleepTimer, now: number): SleepTimer {
  return timer.kind !== 'off' && timer.endsAt > now ? timer : SLEEP_OFF;
}

/** Two timers mean the same thing (same kind, deadlines within `toleranceMs`). */
export function sameTimer(a: SleepTimer, b: SleepTimer, toleranceMs = 0): boolean {
  if (a.kind !== b.kind) return false;
  if (a.kind === 'off' || b.kind === 'off') return true;
  return Math.abs(a.endsAt - b.endsAt) <= toleranceMs;
}
