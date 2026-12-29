import { describe, expect, it } from 'vitest';
import { focusedSeries, seriesPath } from './seriesRoute';

describe('series route', () => {
  it('round-trips a series name through the Books tab URL', () => {
    const path = seriesPath('Shadow of the Leviathan & Co.');
    expect(path).toBe('/audiobooks?series=Shadow%20of%20the%20Leviathan%20%26%20Co.');
    expect(focusedSeries(path.slice(path.indexOf('?')))).toBe('Shadow of the Leviathan & Co.');
  });

  it('names no series for a plain Books tab location', () => {
    expect(focusedSeries('')).toBeNull();
    expect(focusedSeries('?sort=alpha')).toBeNull();
  });
});
