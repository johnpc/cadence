// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { effectiveSort } from './effectiveSort';

describe('effectiveSort', () => {
  it('opens the Finished view newest-first and everything else A–Z, unless the user chose', () => {
    expect(effectiveSort(null, 'finished')).toBe('finished');
    expect(effectiveSort(null, 'all')).toBe('alpha');
    expect(effectiveSort(null, 'wanted')).toBe('alpha');
    expect(effectiveSort('added', 'finished')).toBe('added');
  });
});
