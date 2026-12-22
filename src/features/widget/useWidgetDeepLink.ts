import { useEffect, useRef } from 'react';
import { useHistory } from 'react-router-dom';
import { App } from '@capacitor/app';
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
  // The player context hands out a new `playQueue` identity on re-render (e.g.
  // when the session resolves). The effect must not re-run on that: a deep link
  // waiting for the session would be dropped by the cleanup's `alive = false`.
  const playQueueRef = useRef(playQueue);
  playQueueRef.current = playQueue;
  useEffect(() => {
    let alive = true;
    const playQueue: typeof playQueueRef.current = (tracks, index) =>
      playQueueRef.current(tracks, index);
    let simulatorAutoplay = false;
    const route = (url: string | undefined) => {
      if (!url) return;
      void import('./deepLinkRoute').then((m) =>
        m.routeDeepLink(url, { history, playQueue, alive: () => alive, simulatorAutoplay }),
      );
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
  }, [history]);
}
