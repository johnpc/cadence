import { describe, expect, it } from 'vitest';
import { formatRating, scoreAriaLabel, sourceLabel } from './formatScore';

describe('formatScore', () => {
  it('rounds the rating to one decimal', () => {
    expect(formatRating(4.51160103976124)).toBe('4.5');
    expect(formatRating(4)).toBe('4.0');
    expect(formatRating(3.95)).toBe('4.0');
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
