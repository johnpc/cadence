import { describe, expect, it } from 'vitest';
import { formatRemaining, minutesLabel, sleepLabel } from './sleepLabel';

describe('formatRemaining', () => {
  it('rounds up to whole seconds, m:ss under an hour, h:mm:ss above', () => {
    expect(formatRemaining(0)).toBe('0:00');
    expect(formatRemaining(-5)).toBe('0:00');
    expect(formatRemaining(Number.NaN)).toBe('0:00');
    expect(formatRemaining(1)).toBe('0:01');
    expect(formatRemaining(59_400)).toBe('1:00');
    expect(formatRemaining(5 * 60_000)).toBe('5:00');
    expect(formatRemaining(61 * 60_000 + 5_000)).toBe('1:01:05');
  });
});

describe('sleepLabel', () => {
  it('names what the timer will do; null when off', () => {
    expect(sleepLabel({ kind: 'off' }, '0:00')).toBeNull();
    expect(sleepLabel({ kind: 'minutes', endsAt: 1 }, '4:59')).toBe('Sleep in 4:59');
    expect(sleepLabel({ kind: 'chapter', endsAt: 1 }, '12:00')).toBe(
      'Sleep at the end of this chapter (12:00)',
    );
  });
});

describe('minutesLabel', () => {
  it('reads minutes as minutes and whole hours as hours', () => {
    expect(minutesLabel(5)).toBe('5 min');
    expect(minutesLabel(45)).toBe('45 min');
    expect(minutesLabel(60)).toBe('1 hour');
    expect(minutesLabel(120)).toBe('2 hours');
  });
});
