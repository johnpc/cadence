import { useMemo, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useDebounced } from '../../lib/useDebounced';
import { searchSource } from '../search/searchSource';
import { useAddToPlaylist } from './playlistsApi';
import { touchPlaylistAdd } from './recentPlaylistAdds';
import { songCandidates, addStateFor } from './finderCandidates';
import { useToast } from '../toast/useToast';
import type { JellyfinItem } from '../../lib/jellyfinTypes';

/** Drives the playlist page's song finder: a search box whose hits can be added
 * to THIS playlist in place — no trip to the Search tab, no playlist picker, no
 * way back to find. Searches the same source as the Search tab (debounced, song
 * hits only), tracks which hits were just added so their button flips to a
 * check before the playlist refetch lands, and toasts the real outcome. */
export function usePlaylistSongFinder(
  playlistId: string,
  playlistName: string,
  existing: JellyfinItem[],
) {
  const [query, setQuery] = useState('');
  const term = useDebounced(query, 300).trim();
  const q = useQuery({
    queryKey: ['playlist-finder', term],
    queryFn: () => searchSource(term, 30),
    enabled: term.length > 0,
    staleTime: 30_000,
    placeholderData: keepPreviousData,
  });
  const add = useAddToPlaylist();
  const toast = useToast();
  const [added, setAdded] = useState<string[]>([]);

  const existingIds = useMemo(() => new Set(existing.map((t) => t.Id)), [existing]);
  const addedIds = useMemo(() => new Set(added), [added]);
  const results = useMemo(() => songCandidates(q.data ?? []), [q.data]);

  const addSong = (track: JellyfinItem) => {
    setAdded((a) => [...a, track.Id]);
    touchPlaylistAdd(playlistId, Date.now());
    add.mutate(
      { playlistId, itemId: track.Id },
      {
        onSuccess: () => toast(`Added to ${playlistName}`),
        onError: () => {
          setAdded((a) => a.filter((id) => id !== track.Id)); // restore — add failed
          toast(`Couldn't add to ${playlistName}`);
        },
      },
    );
  };

  return {
    query,
    setQuery,
    results,
    stateFor: (track: JellyfinItem) => addStateFor(track, existingIds, addedIds),
    addSong,
    /** The box has a term and nothing has come back for it yet. */
    isSearching: term.length > 0 && q.isLoading,
    isError: q.isError,
    /** A term produced no songs (as opposed to an empty box). */
    isEmpty: term.length > 0 && !q.isLoading && !q.isError && results.length === 0,
    hasTerm: term.length > 0,
  };
}
