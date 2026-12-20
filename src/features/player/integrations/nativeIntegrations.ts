import { attachNativeNowPlaying } from './nativeNowPlaying';
import { attachWatchRemote } from './watchRemote';
import { attachNativeQueueSync } from './nativeQueueSync';
import { NativeAudio, type NativeAudioElement } from '../engine/nativeAudio';
import type { PlayerEngine } from '../engine/types';

/**
 * The subscribers that only matter with a native bridge present (the iOS app,
 * or an e2e run that injects a fake bridge): the OS Now Playing mirror, the
 * Apple Watch remote, and — when the native audio engine is driving — the
 * queue/reporting sync. Loaded as its own chunk so the web entry stays inside
 * its size budget.
 */
export function attachNativeIntegrations(
  engine: PlayerEngine,
  nativeAudio: NativeAudioElement | null,
  onReported: () => void,
): () => void {
  const detach = [attachNativeNowPlaying(engine), attachWatchRemote(engine)];
  if (nativeAudio) detach.push(attachNativeQueueSync(engine, nativeAudio, NativeAudio, onReported));
  return () => detach.forEach((off) => off());
}
