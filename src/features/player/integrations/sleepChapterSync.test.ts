// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { startedEngine, track } from '../../../test/engineHarness';
import { attachSleepChapterSync, REARM_TOLERANCE_MS } from './sleepChapterSync';

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-28T22:00:00Z'));
});
afterEach(() => {
  vi.useRealTimers();
});

const flush = async () => {
  for (let i = 0; i < 6; i++) await Promise.resolve();
};

describe('attachSleepChapterSync', () => {
  it('re-arms a chapter timer when a seek or a speed change moves the chapter end', async () => {
    const { engine, audio } = startedEngine();
    const chapters = vi.fn(() =>
      Promise.resolve([
        { name: 'One', start: 0 },
        { name: 'Two', start: 200 },
      ]),
    );
    const off = attachSleepChapterSync(engine, { chapters });
    engine.playQueue([track('a', { Type: 'AudioBook' })], 0);
    audio.loadMetadata(300);
    audio.tick(100);
    engine.armSleep({ kind: 'chapter', endsAt: Date.now() + 100_000 });
    await flush();
    expect(chapters).toHaveBeenCalledWith('a');
    // At 100 s, chapter Two starts at 200 s → 100 s away: the deadline stands.
    expect(engine.state.get().sleep).toEqual({ kind: 'chapter', endsAt: Date.now() + 100_000 });
    audio.tick(150); // seeked forward: 50 s left
    expect(engine.state.get().sleep).toEqual({ kind: 'chapter', endsAt: Date.now() + 50_000 });
    engine.setRate(2); // twice the speed: 25 s left
    expect(engine.state.get().sleep).toEqual({ kind: 'chapter', endsAt: Date.now() + 25_000 });
    expect(chapters).toHaveBeenCalledTimes(1); // cached per track
    off();
    audio.tick(190);
    expect(engine.state.get().sleep).toEqual({ kind: 'chapter', endsAt: Date.now() + 25_000 });
  });

  it('a song (or a failed fetch) ends at the file end; drift under the tolerance is left alone', async () => {
    const { engine, audio } = startedEngine();
    const chapters = vi.fn(() => Promise.reject(new Error('offline')));
    attachSleepChapterSync(engine, { chapters });
    engine.playQueue([track('a')], 0); // a song: never asks for markers
    audio.loadMetadata(300);
    audio.tick(10);
    engine.armSleep({ kind: 'chapter', endsAt: Date.now() + 290_000 });
    await flush();
    expect(chapters).not.toHaveBeenCalled();
    audio.tick(10 + REARM_TOLERANCE_MS / 2000); // under the tolerance
    expect(engine.state.get().sleep).toEqual({ kind: 'chapter', endsAt: Date.now() + 290_000 });
    audio.tick(250); // seeked: 50 s left in the song
    expect(engine.state.get().sleep).toEqual({ kind: 'chapter', endsAt: Date.now() + 50_000 });

    // A book whose markers cannot be fetched still ends at the part's end.
    engine.playQueue([track('b', { Type: 'AudioBook' })], 0);
    audio.loadMetadata(120);
    audio.tick(100);
    engine.armSleep({ kind: 'chapter', endsAt: Date.now() + 999_000 });
    await flush();
    expect(chapters).toHaveBeenCalledWith('b');
    expect(engine.state.get().sleep).toEqual({ kind: 'chapter', endsAt: Date.now() + 20_000 });
  });

  it('does nothing for a minute timer, and stops watching once the timer is off', () => {
    const { engine, audio } = startedEngine();
    attachSleepChapterSync(engine, { chapters: () => Promise.resolve([]) });
    engine.playQueue([track('a')], 0);
    audio.loadMetadata(300);
    const minutes = { kind: 'minutes' as const, endsAt: Date.now() + 60_000 };
    engine.armSleep(minutes);
    audio.tick(100);
    expect(engine.state.get().sleep).toEqual(minutes);
    engine.armSleep({ kind: 'off' });
    audio.tick(200);
    expect(engine.state.get().sleep).toEqual({ kind: 'off' });
  });
});
