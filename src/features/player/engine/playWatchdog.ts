import type { AudioLike, LogFn } from './types';

/** How long an explicit play may produce no audio before the element is
 * presumed dead and the track is loaded again from scratch. Long enough for a
 * slow stream to answer (a real one fires `play` almost immediately, even when
 * the audio then buffers), short enough that a listener is not left staring at
 * a play button that did nothing. */
export const PLAY_TIMEOUT_MS = 8_000;

/**
 * "I pressed play and nothing happened."
 *
 * An element whose stream iOS dropped while the app was backgrounded answers
 * `play()` with a promise that never settles and fires NO events at all — not
 * `play`, not `error`, not `timeupdate`. Device diagnostics caught exactly
 * that: six taps on a paused audiobook, seven pending promises, silence, and
 * the app had to be killed. Nothing else in the engine can see it, because
 * "no events" is indistinguishable from "nothing happened" without a clock.
 *
 * So: armed by every explicit play, disarmed the moment the element really
 * starts (its `play` event) or the user gives up on sound. If the deadline
 * passes with the element still paused, the engine is told the element is dead.
 */
export interface PlayWatchdog {
  /** An explicit play was requested — start the clock. */
  arm(): void;
  disarm(): void;
}

export function createPlayWatchdog(
  audio: Pick<AudioLike, 'paused' | 'currentTime'>,
  timeoutMs: number,
  /** Does the user still want sound, on an element we own (never casting)? */
  wantsSound: () => boolean,
  onDead: () => void,
  log: LogFn,
): PlayWatchdog {
  let timer: ReturnType<typeof setTimeout> | null = null;
  const disarm = () => {
    if (timer) clearTimeout(timer);
    timer = null;
  };
  return {
    disarm,
    arm: () => {
      disarm();
      timer = setTimeout(() => {
        timer = null;
        // Playing (or the user no longer wants sound): nothing to recover.
        if (!audio.paused || !wantsSound()) return;
        log('play-watchdog', 'play produced no audio', {
          waitedMs: String(timeoutMs),
          pos: audio.currentTime.toFixed(1),
        });
        onDead();
      }, timeoutMs);
    },
  };
}
