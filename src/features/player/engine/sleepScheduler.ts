import { fadeFactor, remainingMs, SLEEP_FADE_SECONDS, sleepPhase } from './sleepTimer';
import type { SleepTimer } from '../types';
import type { AudioLike } from './types';

/**
 * Runs a sleep timer against the clock: waits for the fade window, lowers the
 * element's volume tick by tick through it, and calls `onDue` at the deadline.
 * One timer at a time; arming again replaces the schedule.
 *
 * An element that keeps the deadline itself (`sleepDeadline` — the iOS native
 * engine, which must pause while this JavaScript is frozen) is handed it and
 * does its own fade; here only a due-check remains, so that when the web IS
 * awake at the deadline the state is cleared promptly instead of waiting for
 * the element's own `sleeptimer` event.
 */
export interface SleepScheduler {
  arm(timer: SleepTimer): void;
  clear(): void;
  /** Put the element back at the listener's level (after a pause or a cancel
   * mid-fade). */
  restoreVolume(): void;
}

/** How often the fade re-levels the element. */
export const FADE_TICK_MS = 250;

export function createSleepScheduler(
  audio: AudioLike,
  level: () => number,
  onDue: () => void,
  now: () => number = () => Date.now(),
): SleepScheduler {
  let wait: ReturnType<typeof setTimeout> | null = null;
  let fade: ReturnType<typeof setInterval> | null = null;
  let armed: SleepTimer = { kind: 'off' };
  const elementOwns = typeof audio.sleepDeadline === 'function';

  const stopTimers = () => {
    if (wait) clearTimeout(wait);
    if (fade) clearInterval(fade);
    wait = null;
    fade = null;
  };

  const restoreVolume = () => {
    audio.volume = level();
  };

  const due = () => {
    stopTimers();
    armed = { kind: 'off' };
    onDue();
  };

  const tick = () => {
    const phase = sleepPhase(armed, now());
    if (phase === 'due') return due();
    if (phase !== 'fading' || elementOwns) return;
    audio.volume = level() * fadeFactor(remainingMs(armed, now()));
  };

  const schedule = () => {
    stopTimers();
    if (armed.kind === 'off') return;
    const t = now();
    const phase = sleepPhase(armed, t);
    if (phase === 'due') return due();
    if (phase === 'fading' || elementOwns) {
      // Fading already (or just watching for the deadline): tick until due.
      fade = setInterval(tick, elementOwns ? 1000 : FADE_TICK_MS);
      tick();
      return;
    }
    wait = setTimeout(
      () => {
        wait = null;
        fade = setInterval(tick, FADE_TICK_MS);
        tick();
      },
      remainingMs(armed, t) - SLEEP_FADE_SECONDS * 1000,
    );
  };

  return {
    arm(timer) {
      const wasFading = sleepPhase(armed, now()) === 'fading';
      armed = timer;
      if (elementOwns)
        audio.sleepDeadline?.(timer.kind === 'off' ? null : timer.endsAt, SLEEP_FADE_SECONDS);
      // Pushed out of the fade (or cancelled): the level comes back at once.
      if (wasFading && sleepPhase(timer, now()) !== 'fading') restoreVolume();
      schedule();
    },
    clear() {
      stopTimers();
      armed = { kind: 'off' };
      if (elementOwns) audio.sleepDeadline?.(null, SLEEP_FADE_SECONDS);
    },
    restoreVolume,
  };
}
