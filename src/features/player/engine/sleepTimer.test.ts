// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  chapterDeadline,
  chapterTimer,
  extendTimer,
  fadeFactor,
  minutesTimer,
  remainingMs,
  restoreTimer,
  sameTimer,
  SLEEP_OFF,
  sleepDue,
  sleepMinuteMs,
  sleepPhase,
} from './sleepTimer';

const NOW = 1_000_000;

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('building timers', () => {
  it('a minute count becomes a deadline from now; junk is off', () => {
    expect(minutesTimer(5, NOW)).toEqual({ kind: 'minutes', endsAt: NOW + 300_000 });
    expect(minutesTimer(0, NOW)).toEqual(SLEEP_OFF);
    expect(minutesTimer(-3, NOW)).toEqual(SLEEP_OFF);
    expect(minutesTimer(Number.NaN, NOW)).toEqual(SLEEP_OFF);
  });

  it('a chapter deadline is the seconds left in the chapter at the playback speed', () => {
    expect(chapterDeadline({ position: 100, chapterEnd: 160, rate: 1, now: NOW })).toBe(
      NOW + 60_000,
    );
    expect(chapterDeadline({ position: 100, chapterEnd: 160, rate: 2, now: NOW })).toBe(
      NOW + 30_000,
    );
    expect(chapterDeadline({ position: 170, chapterEnd: 160, rate: 1, now: NOW })).toBe(NOW);
    expect(chapterDeadline({ position: 10, chapterEnd: 60, rate: 0, now: NOW })).toBe(NOW + 50_000);
    expect(chapterDeadline({ position: 10, chapterEnd: 0, rate: 1, now: NOW })).toBeNaN();
    expect(chapterDeadline({ position: 10, chapterEnd: Number.NaN, rate: 1, now: NOW })).toBeNaN();
  });

  it('a chapter timer needs a real deadline', () => {
    expect(chapterTimer(NOW + 5)).toEqual({ kind: 'chapter', endsAt: NOW + 5 });
    expect(chapterTimer(Number.NaN)).toEqual(SLEEP_OFF);
    expect(chapterTimer(0)).toEqual(SLEEP_OFF);
  });

  it('one minute is 60 s outside the dev seam (no window here)', () => {
    expect(sleepMinuteMs()).toBe(60_000);
  });

  it('the dev seam shortens a minute only with a positive number', () => {
    vi.stubGlobal('window', { __CADENCE_SLEEP_MINUTE_MS: 4000 });
    expect(import.meta.env.DEV ? sleepMinuteMs() : 4000).toBe(4000);
    vi.stubGlobal('window', { __CADENCE_SLEEP_MINUTE_MS: -1 });
    expect(sleepMinuteMs()).toBe(60_000);
    vi.stubGlobal('window', {});
    expect(sleepMinuteMs()).toBe(60_000);
  });
});

describe('extending', () => {
  it('adds minutes to the deadline, or to now once it has passed', () => {
    expect(extendTimer({ kind: 'minutes', endsAt: NOW + 10_000 }, 15, NOW)).toEqual({
      kind: 'minutes',
      endsAt: NOW + 10_000 + 900_000,
    });
    expect(extendTimer({ kind: 'minutes', endsAt: NOW - 10_000 }, 15, NOW)).toEqual({
      kind: 'minutes',
      endsAt: NOW + 900_000,
    });
  });

  it('a chapter timer becomes a minute timer; off and junk minutes are unchanged', () => {
    expect(extendTimer({ kind: 'chapter', endsAt: NOW + 1 }, 15, NOW)).toEqual({
      kind: 'minutes',
      endsAt: NOW + 1 + 900_000,
    });
    expect(extendTimer(SLEEP_OFF, 15, NOW)).toEqual(SLEEP_OFF);
    const t = { kind: 'minutes' as const, endsAt: NOW + 1 };
    expect(extendTimer(t, 0, NOW)).toBe(t);
  });
});

describe('reading the clock', () => {
  const t = { kind: 'minutes' as const, endsAt: NOW + 30_000 };

  it('remaining, due', () => {
    expect(remainingMs(t, NOW)).toBe(30_000);
    expect(remainingMs(t, NOW + 40_000)).toBe(0);
    expect(remainingMs(SLEEP_OFF, NOW)).toBe(0);
    expect(sleepDue(t, NOW)).toBe(false);
    expect(sleepDue(t, NOW + 30_000)).toBe(true);
    expect(sleepDue(SLEEP_OFF, NOW + 1e9)).toBe(false);
  });

  it('phases: waiting → fading inside the last 10 s → due', () => {
    expect(sleepPhase(SLEEP_OFF, NOW)).toBe('off');
    expect(sleepPhase(t, NOW)).toBe('waiting');
    expect(sleepPhase(t, NOW + 20_000)).toBe('fading');
    expect(sleepPhase(t, NOW + 20_000, 5)).toBe('waiting');
    expect(sleepPhase(t, NOW + 30_000)).toBe('due');
    expect(sleepPhase(t, NOW + 31_000)).toBe('due');
  });

  it('the fade is linear over its window and clamps', () => {
    expect(fadeFactor(20_000)).toBe(1);
    expect(fadeFactor(10_000)).toBe(1);
    expect(fadeFactor(5_000)).toBe(0.5);
    expect(fadeFactor(0)).toBe(0);
    expect(fadeFactor(-500)).toBe(0);
    expect(fadeFactor(2_000, 0)).toBe(1);
  });

  it('a saved timer is restored only while ahead; sameness has a tolerance', () => {
    expect(restoreTimer(t, NOW)).toBe(t);
    expect(restoreTimer(t, NOW + 30_000)).toEqual(SLEEP_OFF);
    expect(restoreTimer(SLEEP_OFF, NOW)).toEqual(SLEEP_OFF);
    expect(sameTimer(t, { kind: 'minutes', endsAt: t.endsAt + 100 }, 150)).toBe(true);
    expect(sameTimer(t, { kind: 'minutes', endsAt: t.endsAt + 200 }, 150)).toBe(false);
    expect(sameTimer(t, { kind: 'chapter', endsAt: t.endsAt })).toBe(false);
    expect(sameTimer(SLEEP_OFF, SLEEP_OFF)).toBe(true);
  });
});
