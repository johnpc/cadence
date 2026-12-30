import { IonAlert } from '@ionic/react';
import { PLAYLIST_NAME_INPUTS } from './playlistNameInputs';
import { useNewPlaylistFromTrack } from './useNewPlaylistFromTrack';

/** The "New playlist" name prompt reached from the picker's New-playlist row
 * (track "…" menu and now-playing menu): creates a playlist seeded with
 * `itemId` and toasts with a View button (useNewPlaylistFromTrack). */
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
  const create = useNewPlaylistFromTrack(itemId, onNavigate);
  return (
    <IonAlert
      isOpen={open}
      header="New playlist"
      inputs={PLAYLIST_NAME_INPUTS}
      buttons={[
        { text: 'Cancel', role: 'cancel' },
        { text: 'Create', handler: (data: { name?: string }) => create(data.name ?? '') },
      ]}
      onDidDismiss={onClose}
    />
  );
}
