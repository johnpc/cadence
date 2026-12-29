import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { discoverOverrides, resetDiscoverOverrides } from '../discoverOverrides';
import { effectiveBookAvailability, markBookAdding, useBookAvailability } from './bookOverrides';
import { HARBOR_WINDS, SALT_ROAD } from './testBooks';

afterEach(() => resetDiscoverOverrides());

describe('bookOverrides', () => {
  it('a marked book reads Being added, however the server spells it; on Cadence stays', () => {
    markBookAdding('The Salt Road: A Novel', 'mira castellán');
    const { addingBooks } = discoverOverrides.get();
    expect(effectiveBookAvailability(SALT_ROAD, addingBooks)).toBe('BeingAdded');
    expect(effectiveBookAvailability(HARBOR_WINDS, addingBooks)).toBe('OnCadence');
    expect(effectiveBookAvailability({ ...SALT_ROAD, Title: 'Other' }, addingBooks)).toBe(
      'NotOnCadence',
    );
  });

  it('the hook follows the store', () => {
    const { result } = renderHook(() => useBookAvailability(SALT_ROAD));
    expect(result.current).toBe('NotOnCadence');
    act(() => markBookAdding(SALT_ROAD.Title, SALT_ROAD.Author));
    expect(result.current).toBe('BeingAdded');
    act(() => resetDiscoverOverrides());
    expect(result.current).toBe('NotOnCadence');
  });
});
