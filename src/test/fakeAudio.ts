import type { AudioLike } from '../features/player/engine/types';

/**
 * A controllable stand-in for HTMLAudioElement — no DOM, no decoding. It
 * behaves like the real element where the engine depends on it: play() fires
 * `play`, pause() fires `pause`, a new src resets readyState, and tests drive
 * everything else (`waiting`, `ended`, `error`, metadata) with `fire`.
 */
export class FakeAudio implements AudioLike {
  src = '';
  currentTime = 0;
  duration = Number.NaN;
  paused = true;
  ended = false;
  volume = 1;
  playbackRate = 1;
  defaultPlaybackRate = 1;
  readyState = 0;
  error: { code: number } | null = null;
  preload = '';
  muted = false;
  parentNode: unknown = null;
  /** play() rejects with this (once) when set — e.g. a NotAllowedError. */
  rejectNextPlay: Error | null = null;
  /**
   * How play() behaves.
   *
   * - `live`        normal: play() resolves and fires `play`.
   * - `dead`        the element iOS killed — play() returns a promise that never
   *                 settles and NO event ever fires (not `play`, not `error`,
   *                 not `timeupdate`). A fresh `load()` revives it, which is
   *                 exactly why reloading is the only cure.
   * - `always-dead` every load dies too (a stream nothing here can decode).
   */
  playability: 'live' | 'dead' | 'always-dead' = 'live';
  loads = 0;
  /** Set by a test to stand in for an element that keeps the sleep deadline
   * itself (the iOS native engine); absent, the engine runs the fade. */
  sleepDeadline?: (endsAt: number | null, fadeSeconds: number) => void;
  private handlers = new Map<string, Set<() => void>>();

  play(): Promise<void> {
    if (this.playability !== 'live') return new Promise<void>(() => {});
    if (this.rejectNextPlay) {
      const err = this.rejectNextPlay;
      this.rejectNextPlay = null;
      return Promise.reject(err);
    }
    this.paused = false;
    this.fire('play');
    return Promise.resolve();
  }
  pause(): void {
    if (this.paused) return;
    this.paused = true;
    this.fire('pause');
  }
  load(): void {
    this.loads++;
    this.readyState = 0;
    // The load algorithm resets the playback position (which is why the
    // engine remembers the place before a hard reload).
    this.currentTime = 0;
    // A real element starts a new load with no error and a live decoder.
    this.error = null;
    if (this.playability === 'dead') this.playability = 'live';
  }
  removeAttribute(name: string): void {
    if (name === 'src') this.src = '';
  }
  setAttribute(): void {}
  addEventListener(type: string, listener: () => void): void {
    if (!this.handlers.has(type)) this.handlers.set(type, new Set());
    this.handlers.get(type)?.add(listener);
  }
  removeEventListener(type: string, listener: () => void): void {
    this.handlers.get(type)?.delete(listener);
  }
  listenerCount(type: string): number {
    return this.handlers.get(type)?.size ?? 0;
  }
  fire(type: string): void {
    for (const fn of [...(this.handlers.get(type) ?? [])]) fn();
  }
  /** Metadata arrived for the current src. */
  loadMetadata(duration: number): void {
    this.duration = duration;
    this.readyState = 1;
    this.fire('loadedmetadata');
  }
  /** Playback advanced to `seconds`. */
  tick(seconds: number): void {
    this.currentTime = seconds;
    this.fire('timeupdate');
  }
  /** The track played to its natural end. */
  finish(): void {
    this.ended = true;
    this.paused = true;
    this.fire('pause');
    this.fire('ended');
    this.ended = false;
  }
}
