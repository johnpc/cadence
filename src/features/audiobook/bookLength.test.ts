import { describe, expect, it } from 'vitest';
import { audioLengthLabel, bookTotalSeconds } from './bookLength';
import type { JellyfinItem } from '../../lib/jellyfinTypes';

const part = (ticks: number | undefined) =>
  ({ Id: 'p', Name: 'p', Type: 'AudioBook', RunTimeTicks: ticks }) as JellyfinItem;

describe('bookLength', () => {
  it('sums the parts’ run times into seconds, treating unknown parts as zero', () => {
    expect(bookTotalSeconds({ parts: [part(36_000_000_000), part(1_800_000_000)] })).toBe(3780);
    expect(bookTotalSeconds({ parts: [part(undefined), part(600_000_000)] })).toBe(60);
    expect(bookTotalSeconds({ parts: [] })).toBe(0);
  });

  it('labels a length compactly and says nothing when it is unknown', () => {
    expect(audioLengthLabel(37_800)).toBe('10h 30m');
    expect(audioLengthLabel(36_000)).toBe('10h');
    expect(audioLengthLabel(2_700)).toBe('45m');
    expect(audioLengthLabel(29)).toBe('0m');
    expect(audioLengthLabel(0)).toBeNull();
    expect(audioLengthLabel(-5)).toBeNull();
    expect(audioLengthLabel(null)).toBeNull();
    expect(audioLengthLabel(undefined)).toBeNull();
    expect(audioLengthLabel(Number.NaN)).toBeNull();
  });
});
