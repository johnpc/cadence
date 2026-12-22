import type { History } from 'history';
import { downloadLinkItem, isPlayLink, offlineLinkState, parseOpenPath } from './parseDeepLink';
import { log } from '../../lib/diagnostics/diagnosticsStore';
import { writeForceOffline } from '../settings/forceOfflineStore';
import { diagnosticsEnabled } from '../../lib/diagnostics/diagnosticsStore';
import { startFromPlayLink } from './playLink';
import type { JellyfinItem } from '../../lib/jellyfinTypes';

/**
 * What one OS-delivered URL does (its own chunk: a link is rare, the entry
 * bundle is not). A play/download test link runs only with diagnostics on or a
 * simulator autoplay launch; anything else is an in-app path to push, if it is
 * ours and we are not already there.
 */
export function routeDeepLink(
  url: string,
  ctx: {
    history: Pick<History, 'push' | 'location'>;
    playQueue: (tracks: JellyfinItem[], index: number) => void;
    alive: () => boolean;
    simulatorAutoplay: boolean;
  },
): void {
  if (isPlayLink(url) || downloadLinkItem(url)) {
    if (!diagnosticsEnabled() && !ctx.simulatorAutoplay) return;
    startFromPlayLink(url, ctx.playQueue, ctx.alive);
    return;
  }
  const offline = offlineLinkState(url);
  if (offline !== null) {
    if (!diagnosticsEnabled()) return;
    log('deep-link', 'offline mode', { on: String(offline) });
    writeForceOffline(offline);
    return;
  }
  const path = parseOpenPath(url);
  const here = ctx.history.location.pathname + ctx.history.location.search;
  if (ctx.alive() && path && path !== here) ctx.history.push(path);
}
