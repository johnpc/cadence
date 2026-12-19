import { log } from '../../../lib/diagnostics/diagnosticsStore';
import { hasNowPlayingBridge } from '../../nowplaying/nowPlayingBridge';
import { lockScreenHandoff } from '../lockScreenHandoffStore';
import { currentTrack } from '../queue';
import type { PlayerEngine } from '../engine/types';

/** How long a pause in the background must last before the handoff. Short,
 * because iOS suspends the web process soon after audio stops — a handoff that
 * waits too long never happens — yet long enough that pause→play in one breath
 * is not punished with a reload. */
export const HANDOFF_DELAY_MS = 1_000;

/**
 * Hand the lock screen to native while paused in the background (iOS).
 *
 * Device traces proved the mechanism of "lock-screen play does nothing after I
 * take my headphones off": the lock-screen tap IS delivered — to WebKit's own
 * Now Playing client, which forwards it into the web content process. But iOS
 * suspends that process soon after audio stops in the background, so the play
 * sits there until the app is foregrounded (then it runs, which is why opening
 * the app "fixed" it). The native MPRemoteCommandCenter handler never saw a
 * single command: while WebKit's element holds a stream, WebKit is the elected
 * owner even when paused.
 *
 * WebKit only claims Now Playing for an element that holds media. So once the
 * player has been paused and hidden for a moment, release the element (the
 * place is remembered). WebKit drops its claim; the native registration
 * (NowPlayingBridge) is the one left; the next lock-screen tap wakes the UI
 * process, which relays `play` to the web player, whose reload picks up where
 * it left off. Inert on the web and whenever the switch is off.
 */
export function attachLockScreenHandoff(
  engine: Pick<PlayerEngine, 'state' | 'release'>,
  env: { hidden: () => boolean; enabled: () => boolean } = {
    hidden: () => document.visibilityState === 'hidden',
    enabled: () => hasNowPlayingBridge() && lockScreenHandoff.get(),
  },
): () => void {
  let timer: ReturnType<typeof setTimeout> | null = null;
  const clear = () => {
    if (timer) clearTimeout(timer);
    timer = null;
  };
  const eligible = () => {
    const s = engine.state.get();
    return (
      env.enabled() &&
      env.hidden() &&
      s.status === 'paused' &&
      s.health === 'ok' &&
      !!currentTrack(s.queue)
    );
  };
  const evaluate = () => {
    clear();
    if (!eligible()) return;
    timer = setTimeout(() => {
      timer = null;
      if (!eligible()) return;
      log('lockscreen', 'paused in the background — handing the lock screen to native');
      engine.release();
    }, HANDOFF_DELAY_MS);
  };
  const offState = engine.state.subscribe(evaluate);
  document.addEventListener('visibilitychange', evaluate);
  evaluate();
  return () => {
    clear();
    offState();
    document.removeEventListener('visibilitychange', evaluate);
  };
}
