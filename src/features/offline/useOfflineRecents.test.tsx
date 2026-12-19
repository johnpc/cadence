import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { useOfflineRecents } from './useOfflineRecents';
import { touchRecentPlay } from '../library/recentPlays';
import type { OfflineLibrary } from './offlineLibraryData';
import type { OfflineGroup } from './offlineGroups';

const group = (id: string): OfflineGroup => ({
  id,
  title: id,
  subtitle: '',
  tracks: [],
  art: { Id: id } as never,
  round: false,
});
const lib: OfflineLibrary = {
  songs: [],
  albums: [group('al1')],
  artists: [],
  audiobooks: [],
  playlists: [group('pl1')],
};

afterEach(() => localStorage.clear());

describe('useOfflineRecents', () => {
  it('updates live as collections are played', () => {
    const { result } = renderHook(() => useOfflineRecents(lib));
    expect(result.current).toEqual([]);
    act(() => touchRecentPlay('al1', 1000));
    expect(result.current.map((i) => i.group.id)).toEqual(['al1']);
    act(() => touchRecentPlay('pl1', 2000));
    expect(result.current.map((i) => i.group.id)).toEqual(['pl1', 'al1']);
  });
});
