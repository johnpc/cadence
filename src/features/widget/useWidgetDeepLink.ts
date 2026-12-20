import { useEffect } from 'react';
import { useHistory } from 'react-router-dom';
import { App } from '@capacitor/app';
import { isPlayLink, parseOpenPath } from './parseDeepLink';
import { diagnosticsEnabled, log } from '../../lib/diagnostics/diagnosticsStore';
import { getFavoriteSongs } from '../../lib/jellyfinItems';
import { usePlayer } from '../player/usePlayer';

/**
 * Route the app when the OS opens it with a URL — a widget link
 * (`cadence://open?path=/audiobooks`) or a universal link
 * (`https://cadence.jpc.io/audiobook/…`). Listens for Capacitor's `appUrlOpen`
 * and also reads the launch URL once, for a cold start whose event fired before
 * this listener existed. Mounted at the ROOT (AppRoutes, inside the Router), not
 * in the signed-in shell: a link that arrives while signed out still moves the
 * URL, and the sign-in screen sends the user there once they sign in
 * (useSignInForm). Unknown URLs are ignored (stays put). No-op off native.
 */
/** Set by the iOS app in the simulator (MainViewController) for validation runs. */
const simulator = () =>
  (window as { __cadenceSimulator?: { autoplay?: boolean } }).__cadenceSimulator;

export function useWidgetDeepLink(): void {
  const history = useHistory();
  const { playQueue } = usePlayer();
  useEffect(() => {
    let alive = true;
    const route = (url: string | undefined) => {
      if (url && isPlayLink(url)) {
        // A test hook: diagnostics on, or the iOS simulator (native marks it).
        if (!diagnosticsEnabled() && !simulator()) return;
        log('deep-link', 'cadence://play — starting liked songs (diagnostics hook)');
        void getFavoriteSongs(50)
          .then((tracks) => {
            if (alive && tracks.length) playQueue(tracks, 0);
          })
          .catch(() => undefined);
        return;
      }
      const path = url ? parseOpenPath(url) : null;
      if (alive && path && path !== history.location.pathname + history.location.search) {
        history.push(path);
      }
    };
    void App.getLaunchUrl()
      .then((launch) =>
        route(launch?.url ?? (simulator()?.autoplay ? 'cadence://play' : undefined)),
      )
      .catch(() => undefined);
    const handle = App.addListener('appUrlOpen', ({ url }) => route(url));
    return () => {
      alive = false;
      void handle.then((h) => h.remove());
    };
  }, [history, playQueue]);
}
