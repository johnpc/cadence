import { useCallback, useState } from 'react';
import { useToast } from '../../features/toast/useToast';
import { telemetry } from '../../lib/rum';
import {
  addAlbumToCadence,
  addArtistToCadence,
  lookForAlbumNow,
  type AlbumRef,
} from './addToCadence';
import { markArtistAdding } from './discoverOverrides';
import { normalizeArtistName } from './artistNames';

/** Drives every "Add to Cadence" / "Look for it now" button on Discover: runs
 * the Lidarr action, toasts the outcome, and flips the artist (so all its cards)
 * to "Being added" via the session overrides. `busy(name)` tells a card to show
 * its button working; one action per artist at a time. */
export function useAddToCadence() {
  const toast = useToast();
  const [busyKeys, setBusy] = useState<Record<string, true>>({});

  const run = useCallback(
    async (artist: string, action: () => Promise<string>, flip: boolean) => {
      const key = normalizeArtistName(artist);
      setBusy((b) => ({ ...b, [key]: true }));
      // An add is a request for music (the count only; never who or what).
      if (flip) telemetry.track('request_music');
      try {
        const message = await action();
        if (flip) markArtistAdding(artist);
        toast(message);
      } catch (e) {
        toast(e instanceof Error ? e.message : `Couldn’t add ${artist} to Cadence`);
      } finally {
        setBusy((b) => {
          const next = { ...b };
          delete next[key];
          return next;
        });
      }
    },
    [toast],
  );

  const addArtist = useCallback(
    (name: string) => run(name, () => addArtistToCadence(name), true),
    [run],
  );
  const addAlbum = useCallback(
    (album: AlbumRef) => run(album.Artist, () => addAlbumToCadence(album), true),
    [run],
  );
  const lookForAlbum = useCallback(
    (album: AlbumRef) => run(album.Artist, () => lookForAlbumNow(album), false),
    [run],
  );
  const busy = useCallback(
    (artist: string) => busyKeys[normalizeArtistName(artist)] === true,
    [busyKeys],
  );

  return { addArtist, addAlbum, lookForAlbum, busy };
}
