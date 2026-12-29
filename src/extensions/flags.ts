/**
 * The extension registry: which acquisition tools this deployment offers.
 *
 * Cadence's core is a music CLIENT — play, search, library, playlists, offline.
 * Getting music that isn't in the library yet (Lidarr requests, Deezer playlist
 * import, Music Grabber) is an EXTENSION: optional, off unless the deployment
 * turns it on, and reachable from core screens only through `extensions/slots`.
 * Each flag is the one predicate for "is this on here?":
 *
 * - requests      the Lidarr proxy (nginx config.js, or the CadenceConfig plugin)
 * - deezerImport  the CadenceConfig plugin's /Cadence/Deezer endpoints
 * - grab          a Music Grabber URL (build default or Settings)
 * - discover      the music half of the Discover tab — on when EITHER requests
 *                 or deezerImport is (it hides each action the deployment can't do)
 * - bookDiscover  the books half of Discover (the plugin's /Cadence/Books/Discover):
 *                 trending and new audiobooks; the tab shows when discover OR this is on
 * - bookGrab      "Add to Cadence" for books — the plugin has a BookGrab URL
 *
 * ESLint (eslint.config.js) forbids core code from importing extension
 * internals — only this file and `slots/` — so the boundary can't erode.
 */
import {
  bookDiscoverEnabled,
  bookGrabEnabled,
  deezerImportEnabled,
  lidarrProxyEnabled,
} from '../lib/runtimeConfig';
import { musicGrabberConfigured } from '../lib/musicGrabberStore';

export type ExtensionId =
  'requests' | 'deezerImport' | 'grab' | 'discover' | 'bookDiscover' | 'bookGrab';

const FLAGS: Record<ExtensionId, () => boolean> = {
  requests: lidarrProxyEnabled,
  deezerImport: deezerImportEnabled,
  grab: musicGrabberConfigured,
  discover: () => lidarrProxyEnabled() || deezerImportEnabled(),
  bookDiscover: bookDiscoverEnabled,
  bookGrab: () => bookDiscoverEnabled() && bookGrabEnabled(),
};

/** Is this extension offered by this deployment (right now)? */
export const isExtensionEnabled = (id: ExtensionId): boolean => FLAGS[id]();
