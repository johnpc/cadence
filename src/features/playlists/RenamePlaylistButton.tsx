import { IonAlert, IonButton, IonIcon } from '@ionic/react';
import { createOutline } from 'ionicons/icons';
import { useMemo, useState } from 'react';
import { useRenamePlaylist } from './playlistsApi';
import { nextPlaylistName } from './renameName';
import { playlistRenameInputs } from './playlistNameInputs';
import { useToast } from '../toast/useToast';

/** A pencil button + prompt to rename a playlist, prefilled with the current
 * name. Kept separate so PlaylistDetail stays render-thin. */
export function RenamePlaylistButton({
  playlistId,
  currentName,
}: {
  playlistId: string;
  currentName: string;
}) {
  const rename = useRenamePlaylist(playlistId);
  const toast = useToast();
  const [open, setOpen] = useState(false);
  // Stable across re-renders (see playlistNameInputs) so typing isn't wiped.
  const inputs = useMemo(() => playlistRenameInputs(currentName), [currentName]);
  return (
    <>
      <IonButton
        onClick={() => setOpen(true)}
        data-testid="rename-playlist"
        aria-label="Rename playlist"
      >
        <IonIcon slot="icon-only" icon={createOutline} />
      </IonButton>
      <IonAlert
        isOpen={open}
        header="Rename playlist"
        inputs={inputs}
        buttons={[
          { text: 'Cancel', role: 'cancel' },
          {
            text: 'Save',
            handler: (data: { name?: string }) => {
              const name = nextPlaylistName(data.name, currentName);
              if (name)
                rename.mutate(name, {
                  onSuccess: () => toast(`Renamed to "${name}"`),
                  onError: () => toast("Couldn't rename the playlist"),
                });
            },
          },
        ]}
        onDidDismiss={() => setOpen(false)}
      />
    </>
  );
}
