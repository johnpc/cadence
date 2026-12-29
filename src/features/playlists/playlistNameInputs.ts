import type { AlertInput } from '@ionic/react';

/**
 * The one text input of every "name this playlist" prompt — a MODULE CONSTANT
 * on purpose. Ionic's alert rebuilds its input state (dropping what the user
 * typed) whenever the `inputs` prop is a new array, and React recreates an
 * inline literal on every render of the host. A background refetch re-rendering
 * Your Library while someone typed a name made "Create" silently do nothing.
 * One shared reference means a re-render is a no-op for the alert.
 */
export const PLAYLIST_NAME_INPUTS: AlertInput[] = [
  { name: 'name', type: 'text', placeholder: 'Playlist name' },
];

/** The rename prompt's input, prefilled; memoise on the current name. */
export function playlistRenameInputs(currentName: string): AlertInput[] {
  return [{ name: 'name', type: 'text', value: currentName, placeholder: 'Playlist name' }];
}
