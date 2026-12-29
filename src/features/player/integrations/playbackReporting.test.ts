import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('../../../lib/jellyfinFavorites', () => ({
  addFavorite: vi.fn(() => Promise.resolve()),
  removeFavorite: vi.fn(() => Promise.resolve()),
}));
import { attachPlaybackReporting, REPORT_INTERVAL_MS, type ReportApi } from './playbackReporting';
import { startQueue } from '../queue';
import { flush, startedEngine, track } from '../../../test/engineHarness';
import { noteProgressCleared } from '../../../lib/progressGuard';
import { favoriteWrittenFor, noteFavoriteWritten } from '../../../lib/favoriteGuard';

function api(): { [K in keyof ReportApi]: ReturnType<typeof vi.fn> } & ReportApi {
  return {
    start: vi.fn(() => Promise.resolve(true)),
    progress: vi.fn(() => Promise.resolve(true)),
    stopped: vi.fn(() => Promise.resolve(true)),
    reassertFavorite: vi.fn(() => Promise.resolve()),
    save: vi.fn(() => Promise.resolve(true)),
    beacon: vi.fn(() => true),
    queuePlay: vi.fn(),
    notePosition: vi.fn(),
  };
}

describe('attachPlaybackReporting', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('a restored, never-played track reports nothing', () => {
    const { engine } = startedEngine({ queue: startQueue([track('a')]) });
    const reports = api();
    const off = attachPlaybackReporting(engine, vi.fn(), reports);
    vi.advanceTimersByTime(REPORT_INTERVAL_MS * 3);
    off();
    expect(reports.start).not.toHaveBeenCalled();
    expect(reports.stopped).not.toHaveBeenCalled();
  });

  it('Start when really playing, Progress from then on, Stopped on track change', async () => {
    const { engine, audio } = startedEngine();
    const reports = api();
    const onReported = vi.fn();
    attachPlaybackReporting(engine, onReported, reports);
    engine.playQueue([track('a'), track('b')], 0);
    expect(reports.start).toHaveBeenCalledWith('a');
    await flush();
    expect(onReported).toHaveBeenCalledOnce();
    audio.tick(12);
    vi.advanceTimersByTime(REPORT_INTERVAL_MS);
    expect(reports.progress).toHaveBeenCalledWith('a', 12, false);
    engine.pause();
    engine.play(); // same track again: no second Start
    expect(reports.start).toHaveBeenCalledTimes(1);
    engine.next();
    expect(reports.stopped).toHaveBeenCalledWith('a', 12);
    expect(reports.start).toHaveBeenLastCalledWith('b');
    expect(reports.save).not.toHaveBeenCalled(); // music keeps no resume position
  });

  it('re-asserts a favorite written during the session after each report, dropping it after Stopped', async () => {
    const { engine, audio } = startedEngine();
    const reports = api();
    attachPlaybackReporting(engine, vi.fn(), reports);
    noteFavoriteWritten('a', true); // written BEFORE this Start: already in the server snapshot
    engine.playQueue([track('a'), track('b')], 0);
    await flush();
    expect(favoriteWrittenFor('a')).toBeUndefined(); // forgotten at Start
    expect(reports.reassertFavorite).toHaveBeenCalledWith('a'); // after Start (a no-op then)
    noteFavoriteWritten('a', true); // the user hearts the playing song
    audio.tick(12);
    vi.advanceTimersByTime(REPORT_INTERVAL_MS);
    await flush();
    expect(reports.reassertFavorite).toHaveBeenCalledTimes(2); // after Progress
    engine.next();
    await flush();
    expect(reports.reassertFavorite).toHaveBeenCalledTimes(4); // after Stopped(a) and Start(b)
    expect(favoriteWrittenFor('a')).toBeUndefined(); // Stopped: the last write now sticks
  });

  it('a paused track keeps its session but every report says it is paused', async () => {
    const { engine, audio } = startedEngine();
    const reports = api();
    attachPlaybackReporting(engine, vi.fn(), reports);
    engine.playQueue([track('a')], 0);
    audio.tick(12);
    vi.advanceTimersByTime(REPORT_INTERVAL_MS);
    expect(reports.progress).toHaveBeenLastCalledWith('a', 12, false);
    engine.pause();
    vi.advanceTimersByTime(REPORT_INTERVAL_MS * 2);
    // Paused for a while: no Stopped, no new Start, but the server is told.
    expect(reports.stopped).not.toHaveBeenCalled();
    expect(reports.start).toHaveBeenCalledTimes(1);
    expect(reports.progress).toHaveBeenCalledTimes(3);
    expect(reports.progress).toHaveBeenLastCalledWith('a', 12, true);
    engine.play();
    audio.tick(20);
    vi.advanceTimersByTime(REPORT_INTERVAL_MS);
    expect(reports.progress).toHaveBeenLastCalledWith('a', 20, false);
  });

  it('a position that has not moved since the last report is reported paused (a stalled stream)', () => {
    const { engine, audio } = startedEngine();
    const reports = api();
    attachPlaybackReporting(engine, vi.fn(), reports);
    engine.playQueue([track('a')], 0);
    audio.tick(30);
    vi.advanceTimersByTime(REPORT_INTERVAL_MS);
    expect(reports.progress).toHaveBeenLastCalledWith('a', 30, false);
    vi.advanceTimersByTime(REPORT_INTERVAL_MS); // still "playing", still at 30 s
    expect(reports.progress).toHaveBeenLastCalledWith('a', 30, true);
    audio.tick(41);
    vi.advanceTimersByTime(REPORT_INTERVAL_MS);
    expect(reports.progress).toHaveBeenLastCalledWith('a', 41, false);
  });

  it('a failed Stopped still drops the guard entry', async () => {
    const { engine } = startedEngine();
    const reports = api();
    reports.stopped.mockReturnValue(Promise.reject(new Error('offline')));
    attachPlaybackReporting(engine, vi.fn(), reports);
    engine.playQueue([track('a'), track('b')], 0);
    noteFavoriteWritten('a', false);
    engine.next();
    await flush();
    expect(favoriteWrittenFor('a')).toBeUndefined();
  });

  it('the real re-assert writes the noted favorite again, and nothing when none was noted', async () => {
    const { jellyfinReassert } = await import('./playbackReporting');
    const { addFavorite, removeFavorite } = await import('../../../lib/jellyfinFavorites');
    vi.mocked(addFavorite).mockClear();
    vi.mocked(removeFavorite).mockClear();
    await jellyfinReassert('none');
    expect(addFavorite).not.toHaveBeenCalled();
    noteFavoriteWritten('x', true);
    await jellyfinReassert('x');
    expect(addFavorite).toHaveBeenCalledWith('x');
    noteFavoriteWritten('y', false);
    await jellyfinReassert('y');
    expect(removeFavorite).toHaveBeenCalledWith('y');
  });

  it('skips a Progress tick at position 0 and a failed Start does not fire onReported', async () => {
    const { engine } = startedEngine();
    const reports = api();
    reports.start.mockReturnValue(Promise.reject(new Error('offline')));
    const onReported = vi.fn();
    attachPlaybackReporting(engine, onReported, reports);
    engine.playQueue([track('a')], 0);
    vi.advanceTimersByTime(REPORT_INTERVAL_MS);
    await flush();
    expect(reports.progress).not.toHaveBeenCalled();
    expect(onReported).not.toHaveBeenCalled();
    expect(reports.queuePlay).toHaveBeenCalledWith('a', false);
  });

  it('a Start the server did not take goes to the play outbox; one it took does not', async () => {
    const { engine } = startedEngine();
    const reports = api();
    reports.start.mockReturnValueOnce(Promise.resolve(false));
    const onReported = vi.fn();
    attachPlaybackReporting(engine, onReported, reports);
    engine.playQueue([track('a'), track('bk', { Type: 'AudioBook' })], 0);
    await flush();
    expect(reports.queuePlay).toHaveBeenCalledWith('a', false);
    expect(onReported).not.toHaveBeenCalled();
    engine.next();
    await flush();
    expect(reports.start).toHaveBeenCalledWith('bk');
    expect(onReported).toHaveBeenCalledTimes(1);
    expect(reports.queuePlay).toHaveBeenCalledTimes(1);
  });

  it("keeps a book's position when the report or the save did not land", async () => {
    const { engine, audio } = startedEngine();
    const reports = api();
    const off = attachPlaybackReporting(engine, vi.fn(), reports);
    engine.playQueue([track('bk', { Type: 'AudioBook' })], 0);
    audio.tick(600);
    // The Progress report fails: nothing is saved, the position is kept.
    reports.progress.mockReturnValueOnce(Promise.resolve(false));
    vi.advanceTimersByTime(REPORT_INTERVAL_MS);
    await flush();
    expect(reports.save).not.toHaveBeenCalled();
    expect(reports.notePosition).toHaveBeenCalledWith('bk', 600);
    // The report lands but the save does not: kept too.
    audio.tick(650);
    reports.save.mockReturnValueOnce(Promise.resolve(false));
    vi.advanceTimersByTime(REPORT_INTERVAL_MS);
    await flush();
    await flush(); // report → save → keep is a longer chain
    expect(reports.notePosition).toHaveBeenCalledWith('bk', 650);
    // Both land: nothing more is kept.
    audio.tick(700);
    vi.advanceTimersByTime(REPORT_INTERVAL_MS);
    await flush();
    await flush();
    expect(reports.notePosition).toHaveBeenCalledTimes(2);
    // Stopped fails on detach: the final position is kept.
    audio.tick(720);
    reports.stopped.mockReturnValueOnce(Promise.resolve(false));
    off();
    await flush();
    await flush();
    expect(reports.notePosition).toHaveBeenLastCalledWith('bk', 720);
  });

  it('audiobooks save their position after each report and beacon it on pagehide', async () => {
    const { engine, audio } = startedEngine();
    const reports = api();
    const off = attachPlaybackReporting(engine, vi.fn(), reports);
    engine.playQueue([track('bk', { Type: 'AudioBook' })], 0);
    audio.tick(600);
    vi.advanceTimersByTime(REPORT_INTERVAL_MS);
    await flush();
    expect(reports.save).toHaveBeenCalledWith('bk', 600);
    window.dispatchEvent(new Event('pagehide'));
    expect(reports.beacon).toHaveBeenCalledWith('bk', 600);
    off();
    await flush();
    expect(reports.stopped).toHaveBeenCalledWith('bk', 600);
    expect(reports.save).toHaveBeenCalledTimes(2);
  });

  it('never saves a book whose progress was cleared, and repeats the clear after Stopped', async () => {
    const { engine, audio } = startedEngine();
    const reports = api();
    attachPlaybackReporting(engine, vi.fn(), reports);
    engine.playQueue([track('bk', { Type: 'AudioBook' })], 0);
    audio.tick(600);
    let landStopped = () => {};
    reports.stopped.mockReturnValue(new Promise<void>((r) => (landStopped = r)));
    const clearAgain = vi.fn(async () => undefined);
    noteProgressCleared('bk', clearAgain);
    engine.stop();
    await flush();
    expect(clearAgain).not.toHaveBeenCalled(); // the last report is still in flight
    landStopped();
    await flush();
    await flush();
    expect(clearAgain).toHaveBeenCalledOnce();
    expect(reports.save).not.toHaveBeenCalled();
  });

  it('playing a cleared book again saves its position as usual', async () => {
    const { engine, audio } = startedEngine();
    const reports = api();
    attachPlaybackReporting(engine, vi.fn(), reports);
    noteProgressCleared('bk', async () => undefined);
    engine.playQueue([track('bk', { Type: 'AudioBook' })], 0);
    audio.tick(30);
    vi.advanceTimersByTime(REPORT_INTERVAL_MS);
    await flush();
    expect(reports.save).toHaveBeenCalledWith('bk', 30);
  });

  it('a cast does not count as local playback (no Start at position 0)', () => {
    const { engine, cast } = startedEngine({ queue: startQueue([track('a')]) });
    const reports = api();
    attachPlaybackReporting(engine, vi.fn(), reports);
    cast.set({ connected: true, playing: true });
    expect(reports.start).not.toHaveBeenCalled();
  });
});
