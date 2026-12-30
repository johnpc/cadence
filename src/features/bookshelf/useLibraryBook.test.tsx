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
import { useLibraryBook } from './useLibraryBook';

describe('useLibraryBook', () => {
  it('finds the book by any part, null otherwise', () => {
    expect(renderHook(() => useLibraryBook('p2')).result.current?.id).toBe('p1');
    expect(renderHook(() => useLibraryBook('zz')).result.current).toBeNull();
    expect(renderHook(() => useLibraryBook(null)).result.current).toBeNull();
  });
});
