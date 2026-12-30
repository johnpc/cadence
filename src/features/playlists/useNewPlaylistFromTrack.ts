import { useHistory } from 'react-router-dom';
import { useCreatePlaylistWithItems } from './playlistCreate';
import { useToast } from '../toast/useToast';

/** Create a playlist seeded with one track and toast "Created “name”" with a
 * View button that opens it (`onNavigate` lets the full player close itself).
 * Shared by the name prompt and the picker's "Create “typed name”" row so both
 * paths behave identically. Returns the create function. */
export function useNewPlaylistFromTrack(itemId: string, onNavigate?: () => void) {
  const createWith = useCreatePlaylistWithItems();
  const toast = useToast();
  const history = useHistory();
  return (rawName: string) => {
    const name = rawName.trim();
    if (!name) return;
    createWith.mutate(
      { name, itemIds: [itemId] },
      {
        onSuccess: (id) =>
          toast(`Created "${name}"`, {
            label: 'View',
            onPress: () => {
              history.push(`/playlist/${id}`);
              onNavigate?.();
            },
          }),
        onError: () => toast("Couldn't create the playlist"),
      },
    );
  };
}
