import { describe, expect, it, vi } from 'vitest';
vi.mock('../../../lib/jellyfinPlayback', () => ({
  reportPlaybackStart: vi.fn(() => Promise.resolve()),
  reportPlaybackProgress: vi.fn(() => Promise.resolve()),
  reportPlaybackStopped: vi.fn(() => Promise.resolve()),
  savePlaybackPosition: vi.fn(() => Promise.resolve()),
  beaconPlaybackPosition: vi.fn(() => true),
}));
vi.mock('../../../lib/jellyfinItems', () => ({ getInstantMix: vi.fn(() => Promise.resolve([])) }));
import { reportPlaybackStart, reportPlaybackStopped } from '../../../lib/jellyfinPlayback';
import { attachIntegrations } from './attachIntegrations';
import { flush, startedEngine, track } from '../../../test/engineHarness';

describe('attachIntegrations', () => {
  it('wires every subscriber and detaches them all', async () => {
    const { engine } = startedEngine();
    const onReported = vi.fn();
    const off = attachIntegrations(engine, { onReported });
    engine.playQueue([track('a', { Artists: ['Ada'] })], 0);
    expect(document.title).toBe('Song a · Ada');
    expect(reportPlaybackStart).toHaveBeenCalledWith('a');
    await flush();
    expect(onReported).toHaveBeenCalled();
    off();
    expect(reportPlaybackStopped).toHaveBeenCalledWith('a', 0);
    expect(document.title).toBe('Cadence');
  });
});

describe('attachIntegrations with a native bridge', () => {
  it('loads the native subscribers lazily and cancels a detach that beats the import', async () => {
    const w = window as unknown as {
      webkit?: { messageHandlers?: Record<string, { postMessage: (m: unknown) => void }> };
    };
    w.webkit = { messageHandlers: { cadenceNowPlaying: { postMessage: vi.fn() } } };
    const { engine } = startedEngine();
    const off = attachIntegrations(engine, { onReported: vi.fn() });
    off(); // detached before the chunk arrived: nothing may attach later
    await flush();
    await new Promise((r) => setTimeout(r, 0));
    engine.playQueue([track('z')], 0);
    expect(w.webkit?.messageHandlers?.cadenceNowPlaying.postMessage).not.toHaveBeenCalled();
    delete w.webkit;
  });

  it('on the native audio engine the web reporter stands down', async () => {
    vi.resetModules();
    vi.doMock('../engine/nativeAudio', () => ({
      NativeAudio: {},
      nativeAudioAvailable: () => true,
      createNativeAudioElement: () => ({}),
    }));
    const { attachIntegrations: attach } = await import('./attachIntegrations');
    const { startedEngine: started, track: t } = await import('../../../test/engineHarness');
    const { reportPlaybackStart: start } = await import('../../../lib/jellyfinPlayback');
    vi.mocked(start).mockClear();
    const { engine } = started();
    const audio = { resync: () => Promise.resolve(), onTrackChange: () => undefined } as never;
    const off = attach(engine, { onReported: vi.fn(), audio });
    engine.playQueue([t('n')], 0);
    await flush();
    expect(start).not.toHaveBeenCalled();
    off();
    vi.doUnmock('../engine/nativeAudio');
  });
});
