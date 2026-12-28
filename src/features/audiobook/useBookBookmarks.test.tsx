import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('./bookBookmarksApi', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./bookBookmarksApi')>()),
  getBookBookmarks: vi.fn(),
  postBookBookmark: vi.fn(),
  patchBookmarkNote: vi.fn(),
  deleteBookBookmark: vi.fn(),
}));
const toast = vi.fn();
vi.mock('../toast/useToast', () => ({ useToast: () => toast }));

import {
  deleteBookBookmark,
  getBookBookmarks,
  patchBookmarkNote,
  postBookBookmark,
  type BookmarkRecord,
} from './bookBookmarksApi';
import { markConfigHydrated } from '../../lib/pluginConfigHydration';
import { bookBookmarksKey, useBookBookmarks, useBookmarkMutations } from './useBookBookmarks';

const rec = (over: Partial<BookmarkRecord>): BookmarkRecord => ({
  Id: 'a',
  ItemId: 'book',
  PartId: 'p1',
  PositionSeconds: 42,
  GlobalSeconds: 42,
  Chapter: null,
  Note: null,
  CreatedAt: '2026-12-28T12:00:00Z',
  ...over,
});

let client: QueryClient;
let server: BookmarkRecord[];
let release: () => void;
const held = () =>
  new Promise<void>((resolve) => {
    release = resolve;
  });
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={client}>{children}</QueryClientProvider>
);
const useBoth = () => ({
  list: useBookBookmarks('book'),
  ops: useBookmarkMutations('book'),
});

beforeEach(() => {
  vi.clearAllMocks();
  client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  window.__CADENCE_CONFIG__ = { bookBookmarks: true };
  markConfigHydrated();
  server = [rec({ Id: 'a', GlobalSeconds: 300 }), rec({ Id: 'b', GlobalSeconds: 42 })];
  vi.mocked(getBookBookmarks).mockImplementation(async () => [...server]);
  vi.mocked(postBookBookmark).mockImplementation(async (_book, input) => {
    await held();
    const saved = rec({ Id: 'srv', ...input, Note: input.Note ?? null });
    server.push(saved);
    return saved;
  });
  vi.mocked(patchBookmarkNote).mockImplementation(async (_book, id, note) => {
    await held();
    return rec({ ...server.find((b) => b.Id === id)!, Note: note || null });
  });
  vi.mocked(deleteBookBookmark).mockImplementation(async (_book, id) => {
    await held();
    server = server.filter((b) => b.Id !== id);
  });
});

afterEach(() => {
  delete window.__CADENCE_CONFIG__;
});

describe('useBookBookmarks', () => {
  it('fetches one book’s bookmarks in listening order once the plugin flag is on', async () => {
    const { result } = renderHook(() => useBookBookmarks('book'), { wrapper });
    await waitFor(() => expect(result.current.map((b) => b.Id)).toEqual(['b', 'a']));
    expect(getBookBookmarks).toHaveBeenCalledWith('book');
  });

  it('is empty and never fetches without the flag, or without a book', async () => {
    const { result: noBook } = renderHook(() => useBookBookmarks(null), { wrapper });
    expect(noBook.current).toEqual([]);
    window.__CADENCE_CONFIG__ = {};
    const { result } = renderHook(() => useBookBookmarks('book'), { wrapper });
    expect(result.current).toEqual([]);
    await act(() => Promise.resolve());
    expect(getBookBookmarks).not.toHaveBeenCalled();
  });
});

describe('useBookmarkMutations', () => {
  it('adds optimistically, then swaps the placeholder for the server’s record', async () => {
    const { result } = renderHook(useBoth, { wrapper });
    await waitFor(() => expect(result.current.list).toHaveLength(2));
    let saved: Promise<BookmarkRecord | null>;
    act(() => {
      saved = result.current.ops.add({
        PartId: 'p1',
        PositionSeconds: 100,
        GlobalSeconds: 100,
        Chapter: 'Part 1',
      });
    });
    await waitFor(() => expect(result.current.list).toHaveLength(3));
    expect(result.current.list[1].Id).toMatch(/^pending-/);
    expect(result.current.list[1].GlobalSeconds).toBe(100);
    await waitFor(() => expect(postBookBookmark).toHaveBeenCalled());
    release();
    expect((await saved!)?.Id).toBe('srv');
    await waitFor(() => expect(result.current.list.map((b) => b.Id)).toEqual(['b', 'srv', 'a']));
    expect(toast).not.toHaveBeenCalled();
  });

  it('drops the placeholder and toasts when the server refuses, resolving null', async () => {
    vi.mocked(postBookBookmark).mockRejectedValue(new Error('400'));
    const { result } = renderHook(useBoth, { wrapper });
    await waitFor(() => expect(result.current.list).toHaveLength(2));
    let saved: BookmarkRecord | null = rec({});
    await act(async () => {
      saved = await result.current.ops.add({
        PartId: 'p1',
        PositionSeconds: 1,
        GlobalSeconds: 1,
        Chapter: null,
      });
    });
    expect(saved).toBeNull();
    expect(result.current.list).toHaveLength(2);
    expect(toast).toHaveBeenCalledWith("Couldn't save the bookmark");
  });

  it('stores a note into the cached record, and reports a failure without losing the list', async () => {
    const { result } = renderHook(useBoth, { wrapper });
    await waitFor(() => expect(result.current.list).toHaveLength(2));
    let ok: Promise<boolean>;
    act(() => {
      ok = result.current.ops.setNote('b', 'the twist');
    });
    await waitFor(() => expect(patchBookmarkNote).toHaveBeenCalled());
    release();
    expect(await ok!).toBe(true);
    await waitFor(() => expect(result.current.list[0].Note).toBe('the twist'));

    vi.mocked(patchBookmarkNote).mockRejectedValue(new Error('500'));
    let failed = true;
    await act(async () => {
      failed = await result.current.ops.setNote('b', 'lost?');
    });
    expect(failed).toBe(false);
    expect(result.current.list[0].Note).toBe('the twist');
    expect(toast).toHaveBeenCalledWith("Couldn't save the note");
  });

  it('removes optimistically and rolls back with a toast when the server says no', async () => {
    const { result } = renderHook(useBoth, { wrapper });
    await waitFor(() => expect(result.current.list).toHaveLength(2));
    act(() => result.current.ops.remove('b'));
    await waitFor(() => expect(result.current.list.map((b) => b.Id)).toEqual(['a']));
    await waitFor(() => expect(deleteBookBookmark).toHaveBeenCalledWith('book', 'b'));
    release();
    await waitFor(() => expect(server.map((b) => b.Id)).toEqual(['a']));

    // A refusal that takes a moment: the row is gone at once, then comes back.
    vi.mocked(deleteBookBookmark).mockImplementation(async () => {
      await held();
      throw new Error('500');
    });
    act(() => result.current.ops.remove('a'));
    await waitFor(() => expect(result.current.list).toHaveLength(0));
    await waitFor(() => expect(deleteBookBookmark).toHaveBeenCalledWith('book', 'a'));
    release();
    await waitFor(() => expect(toast).toHaveBeenCalledWith("Couldn't delete the bookmark"));
    await waitFor(() => expect(result.current.list.map((b) => b.Id)).toEqual(['a']));
    expect(client.getQueryData(bookBookmarksKey('book'))).toBeDefined();
  });
});
