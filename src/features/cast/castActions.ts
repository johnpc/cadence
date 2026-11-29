import { Capacitor } from '@capacitor/core';
import type { JellyfinItem } from '../../lib/jellyfinTypes';

/**
 * The cast actions the player and UI call, with the controller (Chromecast
 * plugin wiring, session bookkeeping) loaded on first use. Casting needs a TV on
 * the local network, so it is never needed offline and never at launch — the
 * one place a lazy chunk is safe for the player (the full player itself is NOT:
 * downloaded music must play with no connection and no service worker). Keeps
 * the entry chunk under its 50 kB budget (.size-limit.json).
 */
const controller = () => import('./castController');

/** Cast is offered only where it's reliable for the MVP: the native app, whose
 * requestSession() shows the OS Cast picker. */
export function isCastAvailable(): boolean {
  return Capacitor.isNativePlatform();
}

export const castTrack = (track: JellyfinItem): Promise<void> =>
  controller().then((m) => m.castTrack(track));
export const castToggle = (): Promise<void> => controller().then((m) => m.castToggle());
export const castSeek = (seconds: number): Promise<void> =>
  controller().then((m) => m.castSeek(seconds));
export const stopCast = (): Promise<void> => controller().then((m) => m.stopCast());
