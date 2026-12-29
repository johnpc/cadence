// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { pendingMeta, PENDING_COPY } from './pendingCopy';

describe('pendingMeta', () => {
  const now = new Date(2026, 11, 30, 12);
  it('names the day, adding the year only when it differs', () => {
    expect(pendingMeta({ RequestedAt: new Date(2026, 11, 29, 9).toISOString() }, now)).toBe(
      'Requested Dec 29 · being added to Cadence',
    );
    expect(pendingMeta({ RequestedAt: new Date(2025, 0, 3, 9).toISOString() }, now)).toBe(
      'Requested Jan 3, 2025 · being added to Cadence',
    );
  });

  it('survives a malformed stamp', () => {
    expect(pendingMeta({ RequestedAt: 'junk' }, now)).toBe('Requested · being added to Cadence');
    expect(PENDING_COPY.remove('Dune')).toBe(
      'Not coming after all: remove Dune from your requests',
    );
  });
});
