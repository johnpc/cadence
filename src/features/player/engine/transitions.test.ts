// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  canAdvance,
  endedAction,
  errorAction,
  isCasting,
  isPlayingState,
  nextPlayableIndex,
  nextStatus,
} from './transitions';
import { startQueue } from '../queue';
import { track } from '../../../test/engineHarness';

const two = startQueue([track('a'), track('b')], 0);
const lastOfTwo = startQueue([track('a'), track('b')], 1);
const one = startQueue([track('a')], 0);

describe('isPlayingState', () => {
  it('is true while local audio runs (even buffering) or the TV plays', () => {
    expect(isPlayingState({ status: 'playing' })).toBe(true);
    expect(isPlayingState({ status: 'buffering' })).toBe(true);
    expect(isPlayingState({ status: 'casting' })).toBe(true);
    expect(isPlayingState({ status: 'casting-paused' })).toBe(false);
    expect(isPlayingState({ status: 'paused' })).toBe(false);
    expect(isPlayingState({ status: 'idle' })).toBe(false);
  });

  it('isCasting covers both receiver states and nothing else', () => {
    expect(isCasting('casting')).toBe(true);
    expect(isCasting('casting-paused')).toBe(true);
    for (const s of ['idle', 'paused', 'playing', 'buffering'] as const)
      expect(isCasting(s)).toBe(false);
  });
});

describe('canAdvance', () => {
  it('needs a later track, or a wrap under repeat-all with more than one track', () => {
    expect(canAdvance(two, 'off')).toBe(true);
    expect(canAdvance(lastOfTwo, 'off')).toBe(false);
    expect(canAdvance(lastOfTwo, 'all')).toBe(true);
    expect(canAdvance(one, 'all')).toBe(false);
  });
});

describe('nextStatus', () => {
  const el = (paused: boolean, hasTrack = true) => ({ paused, hasTrack });
  it('play → playing; pause → paused (idle without a track)', () => {
    expect(nextStatus('paused', 'play', el(false))).toBe('playing');
    expect(nextStatus('playing', 'pause', el(true))).toBe('paused');
    expect(nextStatus('playing', 'pause', el(true, false))).toBe('idle');
  });
  it('waiting buffers only an element that is trying to play', () => {
    expect(nextStatus('playing', 'waiting', el(false))).toBe('buffering');
    expect(nextStatus('paused', 'waiting', el(true))).toBe('paused');
  });
  it('resumed ends buffering — to paused if the element stopped meanwhile', () => {
    expect(nextStatus('buffering', 'resumed', el(false))).toBe('playing');
    expect(nextStatus('buffering', 'resumed', el(true))).toBe('paused');
    expect(nextStatus('paused', 'resumed', el(true))).toBe('paused');
    expect(nextStatus('playing', 'resumed', el(false))).toBe('playing');
  });
  it('a cast owns the transport: element events never leave casting', () => {
    for (const ev of ['play', 'pause', 'waiting', 'resumed'] as const) {
      expect(nextStatus('casting', ev, el(true))).toBe('casting');
      expect(nextStatus('casting-paused', ev, el(true))).toBe('casting-paused');
    }
  });
});

describe('endedAction', () => {
  const off = { kind: 'off' as const };
  it('sleep-at-chapter-end beats everything', () => {
    const chapter = { kind: 'chapter' as const, endsAt: 1 };
    expect(endedAction({ sleep: chapter, repeat: 'one', queue: two })).toBe('sleep');
  });
  it('repeat-one replays; the end of a non-repeating queue ends; otherwise advance', () => {
    expect(endedAction({ sleep: off, repeat: 'one', queue: lastOfTwo })).toBe('replay');
    expect(endedAction({ sleep: off, repeat: 'off', queue: lastOfTwo })).toBe('end');
    const far = { kind: 'minutes' as const, endsAt: 1_000_000 + 60_000 };
    expect(endedAction({ sleep: far, repeat: 'off', queue: two }, 1_000_000)).toBe('advance');
    // A minute timer about to fade: the end of the file is where it sleeps.
    const near = { kind: 'minutes' as const, endsAt: 1_000_000 + 11_500 };
    expect(endedAction({ sleep: near, repeat: 'off', queue: two }, 1_000_000)).toBe('sleep');
    expect(endedAction({ sleep: far, repeat: 'one', queue: two }, 1_000_000)).toBe('replay');
    expect(endedAction({ sleep: off, repeat: 'all', queue: lastOfTwo })).toBe('advance');
  });
});

describe('errorAction', () => {
  it('is silent before playback ever started (the launch race)', () => {
    expect(errorAction({ started: false, attempts: 0, canSkip: true })).toBe('silent');
  });
  it('retries once, then skips when it can', () => {
    expect(errorAction({ started: true, attempts: 0, canSkip: true })).toBe('retry');
    expect(errorAction({ started: true, attempts: 1, canSkip: true })).toBe('skip');
    expect(errorAction({ started: true, attempts: 1, canSkip: true, maxRetries: 2 })).toBe('retry');
  });

  it('with nowhere to skip, throws the element away once before giving up', () => {
    // A single-track queue (an audiobook): the element itself may be what died,
    // and a fresh load is the only thing that revives it.
    expect(errorAction({ started: true, attempts: 1, canSkip: false })).toBe('hard-retry');
    expect(errorAction({ started: true, attempts: 2, canSkip: false })).toBe('give-up');
  });

  it('tries the server transcode after the retry, before skipping or discarding the element', () => {
    const t = { started: true, canTranscode: true };
    expect(errorAction({ ...t, attempts: 0, canSkip: true })).toBe('retry');
    expect(errorAction({ ...t, attempts: 1, canSkip: true })).toBe('transcode');
    expect(errorAction({ ...t, attempts: 2, canSkip: true })).toBe('skip');
    expect(errorAction({ ...t, attempts: 1, canSkip: false })).toBe('transcode');
    expect(errorAction({ ...t, attempts: 2, canSkip: false })).toBe('hard-retry');
    expect(errorAction({ ...t, attempts: 3, canSkip: false })).toBe('give-up');
  });
});

describe('nextPlayableIndex', () => {
  const q = (index: number) => startQueue([track('a'), track('b'), track('c'), track('d')], index);
  const only =
    (...ids: string[]) =>
    (id: string) =>
      ids.includes(id);

  it('finds the next playable track ahead', () => {
    expect(nextPlayableIndex(q(0), false, only('c'))).toBe(2);
  });
  it('is null when nothing ahead plays (no wrap)', () => {
    expect(nextPlayableIndex(q(2), false, only('a'))).toBeNull();
    expect(nextPlayableIndex(q(3), false, only('a', 'b', 'c'))).toBeNull();
  });
  it('wraps under repeat-all, but never lands on the current track', () => {
    expect(nextPlayableIndex(q(2), true, only('a'))).toBe(0);
    expect(nextPlayableIndex(q(1), true, only('b'))).toBeNull();
  });
  it('is null for an empty queue', () => {
    expect(nextPlayableIndex(startQueue([], 0), true, () => true)).toBeNull();
  });
});
