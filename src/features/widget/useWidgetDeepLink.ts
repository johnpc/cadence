import { useEffect } from 'react';
import { useHistory } from 'react-router-dom';
import { App } from '@capacitor/app';
import { isPlayLink, parseOpenPath } from './parseDeepLink';
import { diagnosticsEnabled, log } from '../../lib/diagnostics/diagnosticsStore';
import { getFavoriteSongs } from '../../lib/jellyfinItems';
import { getSession, onSessionChange } from '../../lib/sessionStore';
import { usePlayer } from '../player/usePlayer';
import { nativeAudioImpl } from '../player/engine/nativeAudioRegistry';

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
export function useWidgetDeepLink(): void {
  const history = useHistory();
  const { playQueue } = usePlayer();
  useEffect(() => {
    let alive = true;
    let simulatorAutoplay = false;
    const route = (url: string | undefined) => {
      if (url && isPlayLink(url)) {
        // A test hook: diagnostics on, or a simulator launch that asked for it.
        if (!diagnosticsEnabled() && !simulatorAutoplay) return;
        log('deep-link', 'play liked songs');
        // At a cold start the session lands after the launch URL; wait for it.
        const start = () =>
          void getFavoriteSongs(50)
            .then((tracks) => {
              if (alive && tracks.length) playQueue(tracks, 0);
            })
            .catch(() => undefined);
        if (getSession()?.token) start();
        else {
          const off = onSessionChange(() => {
            if (!getSession()?.token) return;
            off();
            if (alive) start();
          });
        }
        return;
      }
      const path = url ? parseOpenPath(url) : null;
      if (alive && path && path !== history.location.pathname + history.location.search) {
        history.push(path);
      }
    };
    void App.getLaunchUrl()
      .then((launch) => route(launch?.url))
      .catch(() => undefined);
    // The iOS simulator validation launches with an autoplay request (see
    // NativeAudioPlugin.getEnvironment); the device and the web never set it.
    const native = nativeAudioImpl();
    if (native) {
      void native.plugin
        .getEnvironment()
        .then((env) => {
          if (env.autoplay) {
            simulatorAutoplay = true;
            route('cadence://play');
          }
        })
        .catch(() => undefined);
    }
    const handle = App.addListener('appUrlOpen', ({ url }) => route(url));
    return () => {
      alive = false;
      void handle.then((h) => h.remove());
    };
  }, [history, playQueue]);
}
