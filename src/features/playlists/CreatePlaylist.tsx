import { useState } from 'react';
import { IonAlert, IonButton, IonIcon } from '@ionic/react';
import { add } from 'ionicons/icons';
import { useHistory } from 'react-router-dom';
import { useCreatePlaylist } from './playlistCreate';
import { useToast } from '../toast/useToast';
import { PLAYLIST_NAME_INPUTS } from './playlistNameInputs';

/** A "+" that prompts for a name, creates a playlist and OPENS it — the next
 * thing after naming a playlist is filling it, so land inside it (where the song
 * finder is) instead of leaving the user to hunt for it in the list. */
export function CreatePlaylist() {
  const [open, setOpen] = useState(false);
  const create = useCreatePlaylist();
  const toast = useToast();
  const history = useHistory();
  return (
    <>
      <IonButton
        fill="clear"
        onClick={() => setOpen(true)}
        data-testid="create-playlist"
        aria-label="Create playlist"
      >
        <IonIcon slot="icon-only" icon={add} />
      </IonButton>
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
                create.mutate(name, {
                  onSuccess: (id) => {
                    toast(`Created "${name}"`);
                    history.push(`/playlist/${id}`);
                  },
                  onError: () => toast("Couldn't create the playlist"),
                });
            },
          },
        ]}
        onDidDismiss={() => setOpen(false)}
      />
    </>
  );
}
