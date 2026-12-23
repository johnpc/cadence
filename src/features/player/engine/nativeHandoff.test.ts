import { describe, expect, it } from 'vitest';
import { classifyReport } from './nativeHandoff';

const h = (pendingSrc: string, knownSrc: string, superseded: string[] = []) => ({
  pendingSrc,
  knownSrc,
  superseded: new Set(superseded),
});

describe('classifyReport', () => {
  it('a report about the wanted track is current (also when native names no src)', () => {
    expect(classifyReport('a', h('a', 'a'))).toBe('current');
    expect(classifyReport('b', h('b', 'a'))).toBe('current');
    expect(classifyReport(undefined, h('a', 'a'))).toBe('current');
    expect(classifyReport('', h('a', 'a'))).toBe('current');
  });

  it('a report about the track being left, while the new load is unanswered, is stale', () => {
    expect(classifyReport('a', h('b', 'a'))).toBe('stale');
  });

  it('a late answer for a load that was superseded is stale, not native advancing', () => {
    expect(classifyReport('b', h('c', 'a', ['b']))).toBe('stale');
  });

  it('a track the web never asked for means native advanced on its own', () => {
    expect(classifyReport('c', h('a', 'a'))).toBe('advanced');
    expect(classifyReport('c', h('', ''))).toBe('advanced');
  });

  it('with nothing wanted, a report about the last known track is still current', () => {
    expect(classifyReport('a', h('', 'a'))).toBe('current');
  });
});
