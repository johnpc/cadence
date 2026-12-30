// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';

const track = vi.hoisted(() => vi.fn());
vi.mock('../../../lib/rum', () => ({ telemetry: { track } }));

import { attachTelemetry } from './telemetry';
import { startedEngine, track as song } from '../../../test/engineHarness';

afterEach(() => {
  track.mockClear();
});

describe('attachTelemetry', () => {
  it('counts play_started once per loaded track — not again on resume, again on a replay', () => {
    const { engine } = startedEngine();
    const off = attachTelemetry(engine);
    engine.playQueue([song('a'), song('b')], 0);
    expect(track.mock.calls).toEqual([['play_started']]);
    engine.pause();
    engine.play();
    expect(track).toHaveBeenCalledTimes(1);
    engine.next();
    expect(track).toHaveBeenCalledTimes(2);
    engine.prev();
    expect(track).toHaveBeenCalledTimes(3);
    off();
    engine.next();
    expect(track).toHaveBeenCalledTimes(3);
  });

  it('does not count a track that is loaded but never plays (a restored, paused queue)', () => {
    const { engine } = startedEngine({ queue: { tracks: [song('a')], index: 0 } });
    const off = attachTelemetry(engine);
    expect(engine.state.get().status).toBe('paused');
    expect(track).not.toHaveBeenCalled();
    engine.play();
    expect(track.mock.calls).toEqual([['play_started']]);
    off();
  });

  it('counts play_error when the player gives up on a track', () => {
    const { engine } = startedEngine();
    const off = attachTelemetry(engine);
    engine.playQueue([song('a')], 0);
    engine.state.set({ ...engine.state.get(), status: 'paused', health: 'failed' });
    expect(track.mock.calls).toEqual([['play_started'], ['play_error']]);
    // Recovering and failing again is another error; staying failed is not.
    engine.state.set({ ...engine.state.get(), health: 'ok' });
    engine.state.set({ ...engine.state.get(), health: 'failed' });
    expect(track.mock.calls.filter(([n]) => n === 'play_error')).toHaveLength(2);
    off();
  });
});
