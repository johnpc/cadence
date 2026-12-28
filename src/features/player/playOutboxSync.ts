/**
 * Records pending offline plays (playOutbox) whenever there is a chance the
 * server can be reached again: at start, when a session lands, when Jellyfin
 * answers again, when the browser reports it is back online, when offline mode
 * is switched off, and when the app returns to the foreground. On iOS the
 * native engine reports plays itself; the ones it could not deliver are drained
 * from it first, so one flush covers both engines. One flush at a time; a
 * successful one refreshes the play-derived Home shelves.
 */
import type { QueryClient } from '@tanstack/react-query';
import { getSession, onSessionChange } from '../../lib/sessionStore';
import { getReachability, onReachabilityChange } from '../../lib/reachabilityStore';
import { readForceOffline, onForceOfflineChange } from '../settings/forceOfflineStore';
import { recordPastPlays } from '../../lib/jellyfinPlayHistory';
import { refreshPlayDerivedShelves } from '../home/homeShelfRefresh';
import { NativeAudio, nativeAudioAvailable } from './engine/nativeAudio';
import { addPendingPlays, pendingPlays, type PendingPlay } from './playOutbox';
import { flushPlays } from './playOutboxFlush';

/** Plays the iOS native reporter could not deliver (none off iOS). */
export async function drainNativePlays(): Promise<PendingPlay[]> {
  if (!nativeAudioAvailable()) return [];
  try {
    return (await NativeAudio.drainUnreported()).plays;
  } catch {
    return [];
  }
}

export function startPlayOutboxSync(
  queryClient: Pick<QueryClient, 'invalidateQueries'>,
  drainNative: () => Promise<PendingPlay[]> = drainNativePlays,
): () => void {
  let flushing = false;
  const tryFlush = async () => {
    if (flushing || !getSession() || readForceOffline()) return;
    if (getReachability() === 'offline') return;
    flushing = true;
    try {
      addPendingPlays(await drainNative());
      if (!pendingPlays().length) return;
      if ((await flushPlays(recordPastPlays)) > 0) {
        void refreshPlayDerivedShelves(queryClient as QueryClient);
      }
    } finally {
      flushing = false;
    }
  };
  const kick = () => void tryFlush();
  const onVisible = () => {
    if (document.visibilityState === 'visible') kick();
  };
  const offs = [onSessionChange(kick), onReachabilityChange(kick), onForceOfflineChange(kick)];
  window.addEventListener('online', kick);
  document.addEventListener('visibilitychange', onVisible);
  kick();
  return () => {
    for (const off of offs) off();
    window.removeEventListener('online', kick);
    document.removeEventListener('visibilitychange', onVisible);
  };
}
