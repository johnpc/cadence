import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { JellyfinItem } from '../../lib/jellyfinTypes';

vi.mock('../audiobook/useAudiobookLibrary', () => ({
  useAudiobookLibrary: () => ({
    books: [
      { Id: 'p1', Name: 'Dune', Type: 'AudioBook', Album: 'Dune', IndexNumber: 1 },
      { Id: 'p2', Name: 'Dune', Type: 'AudioBook', Album: 'Dune', IndexNumber: 2 },
    ] as JellyfinItem[],
    highlights: [],
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
}));
import { useShelfBookId } from './useShelfBookId';

describe('useShelfBookId', () => {
  it('maps any part of a book to the id the shelf uses', () => {
    expect(renderHook(() => useShelfBookId('p2')).result.current).toBe('p1');
    expect(renderHook(() => useShelfBookId('p1')).result.current).toBe('p1');
    expect(renderHook(() => useShelfBookId('nope')).result.current).toBeNull();
    expect(renderHook(() => useShelfBookId(null)).result.current).toBeNull();
  });
});
