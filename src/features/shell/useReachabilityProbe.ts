import { useEffect } from 'react';
import { probeServer } from '../../lib/reachabilityProbe';

/** How often to ask the server whether it is back while the app is offline
 * because it was unreachable (not because the user chose Offline mode). */
export const PROBE_INTERVAL_MS = 20_000;

/**
 * While the shell is offline because the server was unreachable, keep probing
 * so the app returns to streaming by itself: every PROBE_INTERVAL_MS, and the
 * moment the app comes back to the foreground. Nothing in the offline shell
 * talks to the server, so without this an iPhone (whose `navigator.onLine` is
 * unreliable) would stay offline until the user did something. Off when the
 * reason is `forced` or the app is online.
 */
export function useReachabilityProbe(enabled: boolean, doc: Document = document): void {
  useEffect(() => {
    if (!enabled) return;
    const timer = setInterval(() => void probeServer(), PROBE_INTERVAL_MS);
    const onVisible = () => {
      if (doc.visibilityState === 'visible') void probeServer();
    };
    doc.addEventListener('visibilitychange', onVisible);
    return () => {
      clearInterval(timer);
      doc.removeEventListener('visibilitychange', onVisible);
    };
  }, [enabled, doc]);
}
