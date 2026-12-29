import { renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

const likeToggle = vi.fn();
vi.mock('../library/useLikeToggle', () => ({
  useLikeToggle: () => ({ liked: true, toggle: likeToggle, busy: false }),
}));
const finishedToggle = vi.fn();
vi.mock('./useFinishedToggle', () => ({
  useFinishedToggle: () => ({ finished: false, toggle: finishedToggle, busy: false }),
}));
const clearProgress = vi.fn(async () => undefined);
vi.mock('./useClearProgress', () => ({ useClearProgress: () => clearProgress }));
const downloadAll = vi.fn(async () => undefined);
const removeAll = vi.fn(async () => undefined);
let dlState = 'none';
vi.mock('../downloads/useDownloadCollection', () => ({
  useDownloadCollection: () => ({
    state: dlState,
    progress: { done: 0, total: 1, fraction: 0.4 },
    busy: false,
    downloadAll,
    removeAll,
  }),
}));
const playQueue = vi.fn();
vi.mock('../player/usePlayer', () => ({ usePlayer: () => ({ playQueue }) }));
const toast = vi.fn();
vi.mock('../toast/useToast', () => ({ useToast: () => toast }));
const shelfToggle = vi.fn();
let shelfOn = false;
vi.mock('../bookshelf/useBookShelf', () => ({
  useBookShelfEnabled: () => shelfOn,
  useShelfToggle: () => ({ shelved: true, toggle: shelfToggle, busy: false }),
}));
const shareItem = vi.hoisted(() => vi.fn());
vi.mock('../share/shareLink', () => ({ shareItem, shareOrigin: () => 'https://x' }));

import { useBookActions } from './useBookActions';
import type { Book } from './groupBooks';
import type { JellyfinItem } from '../../lib/jellyfinTypes';

const SEC = 10_000_000;
const part = (id: string, over: Partial<JellyfinItem> = {}): JellyfinItem =>
  ({ Id: id, Name: 'B', Type: 'AudioBook', RunTimeTicks: 100 * SEC, ...over }) as JellyfinItem;
const fresh: Book = { id: 'a', title: 'B', book: part('a'), parts: [part('a'), part('b')] };
const started: Book = {
  ...fresh,
  parts: [
    part('a', { UserData: { Played: true } }),
    part('b', { UserData: { PlaybackPositionTicks: 20 * SEC } }),
  ],
};

describe('useBookActions', () => {
  it('exposes the flags and forwards the toggles', () => {
    const { result } = renderHook(() => useBookActions(fresh));
    expect(result.current.wanted).toBe(true);
    expect(result.current.finished).toBe(false);
    expect(result.current.downloadFraction).toBe(0.4);
    result.current.toggleWanted();
    result.current.toggleFinished();
    expect(likeToggle).toHaveBeenCalled();
    expect(finishedToggle).toHaveBeenCalled();
  });

  it('plays from the start when fresh, resumes at the first unfinished part when started', () => {
    renderHook(() => useBookActions(fresh)).result.current.play();
    expect(playQueue).toHaveBeenLastCalledWith(fresh.parts, 0);
    const r = renderHook(() => useBookActions(started)).result.current;
    expect(r.started).toBe(true);
    r.play();
    expect(playQueue).toHaveBeenLastCalledWith(started.parts, 1);
  });

  it('can clear progress on a started book, or one the server lists as resumable', () => {
    expect(renderHook(() => useBookActions(fresh)).result.current.clearProgress).toBeNull();
    renderHook(() => useBookActions(started)).result.current.clearProgress?.();
    renderHook(() => useBookActions(fresh, true)).result.current.clearProgress?.();
    expect(clearProgress).toHaveBeenCalledTimes(2);
  });

  it('downloads when not saved and removes when saved', () => {
    dlState = 'none';
    renderHook(() => useBookActions(fresh)).result.current.toggleDownload();
    expect(downloadAll).toHaveBeenCalled();
    dlState = 'downloaded';
    renderHook(() => useBookActions(fresh)).result.current.toggleDownload();
    expect(removeAll).toHaveBeenCalled();
  });

  it('shares the book and toasts the outcome', async () => {
    shareItem.mockResolvedValue('copied');
    renderHook(() => useBookActions(fresh)).result.current.share();
    expect(shareItem).toHaveBeenCalledWith(fresh.book, 'https://x');
    await waitFor(() => expect(toast).toHaveBeenCalledWith('Link copied'));
  });

  it('with a bookshelf, the shortlist control is the shelf', () => {
    shelfOn = true;
    likeToggle.mockClear();
    const { result } = renderHook(() => useBookActions(fresh));
    expect(result.current.shelf).toBe(true);
    expect(result.current.wanted).toBe(true);
    result.current.toggleWanted();
    expect(shelfToggle).toHaveBeenCalled();
    expect(likeToggle).not.toHaveBeenCalled();
    shelfOn = false;
  });
});
