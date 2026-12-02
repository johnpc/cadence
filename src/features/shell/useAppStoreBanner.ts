import { useEffect } from 'react';
import { useStore } from '../../lib/store';
import {
  appStoreBannerDismissedStore,
  dismissAppStoreBanner,
  isNativeShell,
  resolveAppStoreBanner,
  type AppStoreBannerState,
} from './appStoreBannerState';

/** Marks <body> while the banner is up so the CSS can push the Ionic shell down
 * beneath it (appStoreBanner.css) — the banner never overlays a header. */
export const STORE_BANNER_BODY_CLASS = 'app-has-store-banner';

export function useAppStoreBanner(): { state: AppStoreBannerState; dismiss: () => void } {
  const dismissed = useStore(appStoreBannerDismissedStore);
  const state = resolveAppStoreBanner({ native: isNativeShell(), dismissed });
  useEffect(() => {
    document.body.classList.toggle(STORE_BANNER_BODY_CLASS, state === 'shown');
    return () => document.body.classList.remove(STORE_BANNER_BODY_CLASS);
  }, [state]);
  return { state, dismiss: dismissAppStoreBanner };
}
