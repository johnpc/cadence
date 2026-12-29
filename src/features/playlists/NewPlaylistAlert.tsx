import { IonAlert } from '@ionic/react';
import { useHistory } from 'react-router-dom';
import { useCreatePlaylistWithItems } from './playlistCreate';
import { useToast } from '../toast/useToast';
import { PLAYLIST_NAME_INPUTS } from './playlistNameInputs';

/** The "New playlist" name prompt shared by the track "…" menu and the
 * now-playing menu: creates a playlist seeded with `itemId` and toasts, with a
 * "View" button that opens the new playlist (so you can keep building it
 * instead of hunting for it in Your Library). Kept as one component so each
 * menu stays a thin shell. `onNavigate` lets the full player close itself when
 * View is tapped. */
export function NewPlaylistAlert({
  open,
  onClose,
  itemId,
  onNavigate,
}: {
  open: boolean;
  onClose: () => void;
  itemId: string;
  onNavigate?: () => void;
}) {
  const createWith = useCreatePlaylistWithItems();
  const toast = useToast();
  const history = useHistory();
  return (
    <IonAlert
      isOpen={open}
      header="New playlist"
      inputs={PLAYLIST_NAME_INPUTS}
      buttons={[
        { text: 'Cancel', role: 'cancel' },
        {
          text: 'Create',
          handler: (data: { name?: string }) => {
            const name = (data.name ?? '').trim();
            if (name)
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
          },
        },
      ]}
      onDidDismiss={onClose}
    />
  );
}
