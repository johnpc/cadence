import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('./bookShelfApi', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./bookShelfApi')>()),
  getShelf: vi.fn(),
  addToShelf: vi.fn(),
  removeFromShelf: vi.fn(),
  addManyToShelf: vi.fn(),
  removePendingRequest: vi.fn(),
}));
vi.mock('../../lib/haptics', () => ({ tap: vi.fn() }));
const toast = vi.fn();
vi.mock('../toast/useToast', () => ({ useToast: () => toast }));

import {
  addManyToShelf,
  addToShelf,
  getShelf,
  removeFromShelf,
  removePendingRequest,
} from './bookShelfApi';
import { markConfigHydrated } from '../../lib/pluginConfigHydration';
import { setSession } from '../../lib/sessionStore';
import type { JellyfinItem } from '../../lib/jellyfinTypes';
import type { Book } from '../audiobook/groupBooks';
import { isShelfSeeded, markShelfSeeded } from './shelfSeed';
import {
  BOOK_SHELF_KEY,
  useBookShelf,
  useRemovePending,
  useShelfSeed,
  useShelfToggle,
  withoutPending,
  withShelved,
} from './useBookShelf';
import type { PendingBook } from './bookShelfApi';

let client: QueryClient;
let server: Record<string, string>;
let pending: PendingBook[] = [];
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={client}>{children}</QueryClientProvider>
);
const book = (id: string, over: Partial<JellyfinItem> = {}): Book => {
  const p = {
    Id: id,
    Name: id,
    Type: 'AudioBook',
    RunTimeTicks: 6_000_000_000,
    ...over,
  } as JellyfinItem;
  return { id, book: p, title: id, parts: [p] };
};

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  window.__CADENCE_CONFIG__ = { bookShelf: true };
  markConfigHydrated();
  setSession({ token: 't', userId: 'u1' } as never);
  server = { a: '2026-12-01T00:00:00Z' };
  pending = [];
  vi.mocked(getShelf).mockImplementation(async () => ({ shelf: { ...server }, pending }));
  vi.mocked(addToShelf).mockImplementation(async (id) => {
    server[id] = 'now';
  });
  vi.mocked(removeFromShelf).mockImplementation(async (id) => {
    delete server[id];
  });
  vi.mocked(addManyToShelf).mockImplementation(async (ids) => {
    for (const id of ids) server[id] = 'seeded';
    return { ...server };
  });
});

afterEach(() => {
  setSession(null);
  window.__CADENCE_CONFIG__ = {};
});

describe('useBookShelf', () => {
  it('is an empty, ready shelf without the plugin and never fetches', () => {
    window.__CADENCE_CONFIG__ = {};
    const { result } = renderHook(() => useBookShelf(), { wrapper });
    expect(result.current).toEqual({ shelf: {}, pending: [], ready: true });
    expect(getShelf).not.toHaveBeenCalled();
  });

  it('is not ready until the shelf arrives, then holds it', async () => {
    const { result } = renderHook(() => useBookShelf(), { wrapper });
    expect(result.current.ready).toBe(false);
    await waitFor(() => expect(result.current.ready).toBe(true));
    expect(result.current.shelf).toEqual({ a: '2026-12-01T00:00:00Z' });
    expect(result.current.pending).toEqual([]);
  });

  it('is ready (and empty) when the fetch fails, so the page is not stuck', async () => {
    vi.mocked(getShelf).mockRejectedValue(new Error('down'));
    const { result } = renderHook(() => useBookShelf(), { wrapper });
    await waitFor(() => expect(result.current.ready).toBe(true));
    expect(result.current.shelf).toEqual({});
  });
});

describe('useShelfToggle', () => {
  it('adds and removes optimistically and toasts the outcome', async () => {
    const { result } = renderHook(() => useShelfToggle({ id: 'b' }), { wrapper });
    await waitFor(() => expect(client.getQueryData(BOOK_SHELF_KEY)).toBeDefined());
    expect(result.current.shelved).toBe(false);
    act(() => result.current.toggle());
    // Optimistic: shelved before the server has answered (the write is held).
    await waitFor(() => expect(result.current.shelved).toBe(true));
    await waitFor(() => expect(toast).toHaveBeenCalledWith('Added to your bookshelf'));
    expect(addToShelf).toHaveBeenCalledWith('b');
    act(() => result.current.toggle());
    await waitFor(() => expect(toast).toHaveBeenCalledWith('Removed from your bookshelf'));
    expect(removeFromShelf).toHaveBeenCalledWith('b');
    await waitFor(() => expect(result.current.shelved).toBe(false));
  });

  it('rolls back and says so when the server refuses', async () => {
    vi.mocked(addToShelf).mockRejectedValue(new Error('500'));
    const { result } = renderHook(() => useShelfToggle({ id: 'b' }), { wrapper });
    await waitFor(() => expect(client.getQueryData(BOOK_SHELF_KEY)).toBeDefined());
    act(() => result.current.toggle());
    await waitFor(() => expect(toast).toHaveBeenCalledWith("Couldn't add it to your bookshelf"));
    await waitFor(() => expect(result.current.shelved).toBe(false));
  });

  it('withShelved adds with a stamp and removes; withoutPending drops one request', () => {
    const empty = { shelf: {}, pending: [] };
    expect(withShelved(empty, 'x', true, 'now')).toEqual({ shelf: { x: 'now' }, pending: [] });
    expect(withShelved({ shelf: { x: 'now', y: 'then' }, pending: [] }, 'x', false, 'now')).toEqual(
      {
        shelf: { y: 'then' },
        pending: [],
      },
    );
    const p = [
      { Title: 'A', Author: null, RequestedAt: 't' },
      { Title: 'A', Author: 'Z', RequestedAt: 't' },
    ];
    expect(withoutPending({ shelf: {}, pending: p }, 'A', 'Z').pending).toEqual([p[0]]);
  });

  it('useRemovePending drops the row at once and tells the server', async () => {
    pending = [{ Title: 'Salt Road', Author: 'M', RequestedAt: 't' }];
    vi.mocked(removePendingRequest).mockResolvedValue(undefined);
    const { result } = renderHook(() => ({ p: useRemovePending(), s: useBookShelf() }), {
      wrapper,
    });
    await waitFor(() => expect(result.current.s.pending).toHaveLength(1));
    pending = [];
    act(() => result.current.p.remove({ Title: 'Salt Road', Author: 'M', RequestedAt: 't' }));
    await waitFor(() => expect(result.current.s.pending).toHaveLength(0));
    await waitFor(() => expect(toast).toHaveBeenCalledWith('Removed from your requests'));
    expect(removePendingRequest).toHaveBeenCalledWith('Salt Road', 'M');
  });

  it('useRemovePending brings the row back when the server refuses', async () => {
    pending = [{ Title: 'Salt Road', Author: 'M', RequestedAt: 't' }];
    vi.mocked(removePendingRequest).mockRejectedValue(new Error('500'));
    const { result } = renderHook(() => ({ p: useRemovePending(), s: useBookShelf() }), {
      wrapper,
    });
    await waitFor(() => expect(result.current.s.pending).toHaveLength(1));
    act(() => result.current.p.remove(pending[0]));
    await waitFor(() => expect(toast).toHaveBeenCalledWith("Couldn't remove the request"));
    await waitFor(() => expect(result.current.s.pending).toHaveLength(1));
  });
});

describe('useShelfSeed', () => {
  const started = book('s', { UserData: { PlaybackPositionTicks: 1_200_000_000 } });

  it('seeds once per user from past listening and remembers it', async () => {
    renderHook(() => useShelfSeed([book('a'), started, book('n')], {}, true), { wrapper });
    await waitFor(() => expect(addManyToShelf).toHaveBeenCalledWith(['s']));
    await waitFor(() =>
      expect(client.getQueryData(BOOK_SHELF_KEY)).toMatchObject({ shelf: { s: 'seeded' } }),
    );
    expect(isShelfSeeded('u1')).toBe(true);
  });

  it('does nothing when already seeded, when the library is not ready, or with nothing to add', async () => {
    markShelfSeeded('u1');
    const seeded = renderHook(() => useShelfSeed([started], {}, true), { wrapper });
    await waitFor(() => expect(client.getQueryData(BOOK_SHELF_KEY)).toBeDefined());
    expect(addManyToShelf).not.toHaveBeenCalled();
    seeded.unmount();
    localStorage.clear();
    renderHook(() => useShelfSeed([started], {}, false), { wrapper });
    await waitFor(() => expect(client.getQueryData(BOOK_SHELF_KEY)).toBeDefined());
    expect(addManyToShelf).not.toHaveBeenCalled();
    expect(isShelfSeeded('u1')).toBe(false);
    renderHook(() => useShelfSeed([book('n')], {}, true), { wrapper });
    await waitFor(() => expect(isShelfSeeded('u1')).toBe(true));
    expect(addManyToShelf).not.toHaveBeenCalled();
  });

  it('forgets the seed when the server refused it, so the next visit retries', async () => {
    vi.mocked(addManyToShelf).mockRejectedValue(new Error('500'));
    renderHook(() => useShelfSeed([started], {}, true), { wrapper });
    await waitFor(() => expect(addManyToShelf).toHaveBeenCalled());
    await waitFor(() => expect(isShelfSeeded('u1')).toBe(false));
  });
});
