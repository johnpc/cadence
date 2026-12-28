import { afterEach, describe, expect, it } from 'vitest';
import { loadSleepTimer, parseSleepTimer, saveSleepTimer } from './sleepPersistence';

afterEach(() => localStorage.clear());

describe('sleep timer persistence', () => {
  it('parses the two live kinds and treats everything else as off', () => {
    expect(parseSleepTimer(JSON.stringify({ kind: 'minutes', endsAt: 5 }))).toEqual({
      kind: 'minutes',
      endsAt: 5,
    });
    expect(parseSleepTimer(JSON.stringify({ kind: 'chapter', endsAt: 7 }))).toEqual({
      kind: 'chapter',
      endsAt: 7,
    });
    expect(parseSleepTimer(JSON.stringify({ kind: 'minutes' }))).toEqual({ kind: 'off' });
    expect(parseSleepTimer(JSON.stringify({ kind: 'track', endsAt: 1 }))).toEqual({ kind: 'off' });
    expect(parseSleepTimer('not json')).toEqual({ kind: 'off' });
    expect(parseSleepTimer(null)).toEqual({ kind: 'off' });
  });

  it('round-trips a timer still ahead, drops one already past, removes off', () => {
    const ahead = { kind: 'minutes' as const, endsAt: Date.now() + 60_000 };
    saveSleepTimer(ahead);
    expect(loadSleepTimer()).toEqual(ahead);
    saveSleepTimer({ kind: 'chapter', endsAt: Date.now() - 1 });
    expect(loadSleepTimer()).toEqual({ kind: 'off' });
    saveSleepTimer(ahead);
    saveSleepTimer({ kind: 'off' });
    expect(localStorage.getItem('cadence.sleepTimer')).toBeNull();
    expect(loadSleepTimer()).toEqual({ kind: 'off' });
  });
});
