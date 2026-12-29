import { DeletePlaylistButton } from './DeletePlaylistButton';
import { RenamePlaylistButton } from './RenamePlaylistButton';
import { ClonePlaylistButton } from './ClonePlaylistButton';
import type { JellyfinItem } from '../../lib/jellyfinTypes';

/** The playlist page's header-bar actions: rename + delete for one you own,
 * Clone for someone else's, nothing until the header has loaded. */
export function PlaylistToolbar({
  playlistId,
  playlist,
}: {
  playlistId: string;
  playlist: JellyfinItem | null;
}) {
  if (!playlist) return null;
  if (playlist.CanDelete === true) {
    return (
      <>
        <RenamePlaylistButton playlistId={playlistId} currentName={playlist.Name ?? ''} />
        <DeletePlaylistButton playlistId={playlistId} />
      </>
    );
  }
  return <ClonePlaylistButton playlistId={playlistId} name={playlist.Name ?? 'Playlist'} />;
}
