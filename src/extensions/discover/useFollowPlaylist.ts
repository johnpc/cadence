import { useCallback, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useToast } from '../../features/toast/useToast';
import { PLAYLISTS_KEY } from '../../features/playlists/playlistsKeys';
import { importDeezerPlaylist } from '../deezer/deezerApi';
import { markPlaylistFollowing } from './discoverOverrides';

export const FOLLOWED_TOAST = 'Added to Your Library — syncing';

/** Follow a Deezer playlist: import it into Your Library and keep it in sync
 * (the plugin's existing import creates the playlist AND subscribes). On
 * success the card flips to "In Your Library" through the session overrides and
 * the library's playlist queries refresh so the new playlist is already there. */
export function useFollowPlaylist() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState<Record<string, true>>({});

  const follow = useCallback(
    async (deezerId: string) => {
      setBusy((b) => ({ ...b, [deezerId]: true }));
      try {
        const result = await importDeezerPlaylist(deezerId);
        markPlaylistFollowing(deezerId, result.PlaylistId);
        toast(FOLLOWED_TOAST);
        void queryClient.invalidateQueries({ queryKey: PLAYLISTS_KEY });
      } catch (e) {
        toast(e instanceof Error ? e.message : 'Couldn’t follow that playlist');
      } finally {
        setBusy((b) => {
          const next = { ...b };
          delete next[deezerId];
          return next;
        });
      }
    },
    [queryClient, toast],
  );

  return { follow, isFollowing: (deezerId: string) => busy[deezerId] === true };
}
