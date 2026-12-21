import { Capacitor } from '@capacitor/core';
import type { NativeAudioElement, NativeAudioPlugin } from './nativeAudio';

/**
 * Where the engine finds the native iOS audio mirror without carrying it in the
 * entry bundle: the iOS app loads `nativeAudio` as its own chunk before the
 * first render (main.tsx) and registers it here; the web never loads it.
 */
export interface NativeAudioImpl {
  create(): NativeAudioElement;
  plugin: NativeAudioPlugin;
}

let impl: NativeAudioImpl | null = null;

export const registerNativeAudio = (next: NativeAudioImpl | null): void => {
  impl = next;
};

/** The native mirror, when this is the iOS app with the plugin available. */
export const nativeAudioImpl = (): NativeAudioImpl | null => impl;

/** iOS app only: pull in the mirror chunk and register it. Resolves at once elsewhere. */
export async function preloadNativeAudio(
  load: () => Promise<typeof import('./nativeAudio')> = () => import('./nativeAudio'),
): Promise<void> {
  if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== 'ios') return;
  const m = await load();
  if (m.nativeAudioAvailable()) {
    registerNativeAudio({ create: m.createNativeAudioElement, plugin: m.NativeAudio });
  }
}
