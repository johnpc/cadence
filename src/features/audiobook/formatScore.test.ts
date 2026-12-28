import { describe, expect, it } from 'vitest';
import { formatCount, formatRating, scoreAriaLabel, sourceLabel } from './formatScore';

describe('formatScore', () => {
  it('rounds the rating to one decimal', () => {
    expect(formatRating(4.51160103976124)).toBe('4.5');
    expect(formatRating(4)).toBe('4.0');
    expect(formatRating(3.95)).toBe('4.0');
  });

  it('compacts counts', () => {
    expect(formatCount(1)).toBe('1');
    expect(formatCount(345)).toBe('345');
    expect(formatCount(1000)).toBe('1k');
    expect(formatCount(1250)).toBe('1.3k');
    expect(formatCount(10387)).toBe('10k');
    expect(formatCount(999_999)).toBe('1000k');
    expect(formatCount(1_000_000)).toBe('1M');
    expect(formatCount(1_240_000)).toBe('1.2M');
  });

  it('names the source', () => {
    expect(sourceLabel('hardcover')).toBe('Hardcover');
    expect(sourceLabel('openlibrary')).toBe('Open Library');
  });

  it('spells the whole score out for assistive tech', () => {
    expect(scoreAriaLabel({ rating: 4.3, count: 12345, source: 'hardcover', url: 'u' })).toBe(
      'Hardcover rating 4.3 from 12,345 readers',
    );
    expect(scoreAriaLabel({ rating: 5, count: 1, source: 'openlibrary', url: 'u' })).toBe(
      'Open Library rating 5.0 from 1 reader',
    );
  });
});
