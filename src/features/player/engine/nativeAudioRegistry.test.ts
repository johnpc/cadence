// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';

let platform = 'web';
vi.mock('@capacitor/core', () => ({
  Capacitor: { isNativePlatform: () => platform !== 'web', getPlatform: () => platform },
}));

import { nativeAudioImpl, preloadNativeAudio, registerNativeAudio } from './nativeAudioRegistry';

describe('nativeAudioRegistry', () => {
  afterEach(() => registerNativeAudio(null));

  it('is empty until something registers', () => {
    expect(nativeAudioImpl()).toBeNull();
  });

  it('does not even load the mirror chunk off the iOS app', async () => {
    const load = vi.fn();
    platform = 'web';
    await preloadNativeAudio(load as never);
    platform = 'android';
    await preloadNativeAudio(load as never);
    expect(load).not.toHaveBeenCalled();
    expect(nativeAudioImpl()).toBeNull();
  });

  it('registers the mirror on iOS when the plugin is there, and not otherwise', async () => {
    platform = 'ios';
    const create = vi.fn();
    const plugin = {} as never;
    await preloadNativeAudio(() =>
      Promise.resolve({
        nativeAudioAvailable: () => false,
        createNativeAudioElement: create,
        NativeAudio: plugin,
      } as never),
    );
    expect(nativeAudioImpl()).toBeNull();
    await preloadNativeAudio(() =>
      Promise.resolve({
        nativeAudioAvailable: () => true,
        createNativeAudioElement: create,
        NativeAudio: plugin,
      } as never),
    );
    expect(nativeAudioImpl()?.plugin).toBe(plugin);
    nativeAudioImpl()?.create();
    expect(create).toHaveBeenCalled();
  });
});
