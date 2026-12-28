import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('./bookRatingsApi', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./bookRatingsApi')>()),
  getBookRatings: vi.fn(),
  putBookRating: vi.fn(),
  deleteBookRating: vi.fn(),
}));
vi.mock('../../lib/haptics', () => ({ tap: vi.fn() }));
const toast = vi.fn();
vi.mock('../toast/useToast', () => ({ useToast: () => toast }));

import { deleteBookRating, getBookRatings, putBookRating } from './bookRatingsApi';
import { markConfigHydrated } from '../../lib/pluginConfigHydration';
import {
  BOOK_RATINGS_KEY,
  useBookRating,
  useBookRatings,
  useRateBook,
  withRating,
} from './useBookRatings';

let client: QueryClient;
/** A fake server: the GET reflects what PUT/DELETE stored. Writes resolve only
 * when the test releases them, so the optimistic state can be observed first. */
let server: Record<string, number>;
let release: () => void;
const held = () =>
  new Promise<void>((resolve) => {
    release = resolve;
  });
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={client}>{children}</QueryClientProvider>
);

beforeEach(() => {
  vi.clearAllMocks();
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  window.__CADENCE_CONFIG__ = { bookRatings: true };
  markConfigHydrated();
  server = { a: 4 };
  vi.mocked(getBookRatings).mockImplementation(async () => ({ ...server }));
  vi.mocked(putBookRating).mockImplementation(async (id, stars) => {
    await held();
    server[id] = stars;
  });
  vi.mocked(deleteBookRating).mockImplementation(async (id) => {
    await held();
    delete server[id];
  });
});

afterEach(() => {
  delete window.__CADENCE_CONFIG__;
});

describe('withRating', () => {
  it('sets stars, and removes the entry for 0', () => {
    expect(withRating({ a: 2 }, 'b', 5)).toEqual({ a: 2, b: 5 });
    expect(withRating({ a: 2, b: 5 }, 'a', 0)).toEqual({ b: 5 });
  });
});

describe('useBookRatings / useBookRating', () => {
  it('fetches the user’s ratings once the plugin flag is on', async () => {
    const { result } = renderHook(() => useBookRating({ id: 'a' }), { wrapper });
    await waitFor(() => expect(result.current).toBe(4));
    expect(getBookRatings).toHaveBeenCalledTimes(1);
  });

  it('never fetches, and reads unrated, when the server has no ratings plugin', async () => {
    window.__CADENCE_CONFIG__ = {};
    const { result } = renderHook(() => useBookRatings(), { wrapper });
    await new Promise((r) => setTimeout(r, 10));
    expect(result.current).toEqual({});
    expect(getBookRatings).not.toHaveBeenCalled();
  });
});

describe('useRateBook', () => {
  it('flips the shared cache at once, PUTs, then refreshes', async () => {
    const { result } = renderHook(
      () => ({ rating: useBookRating({ id: 'b' }), rate: useRateBook({ id: 'b' }) }),
      { wrapper },
    );
    await waitFor(() => expect(getBookRatings).toHaveBeenCalled());
    act(() => result.current.rate.rate(3));
    await waitFor(() => expect(result.current.rating).toBe(3)); // optimistic, PUT still in flight
    expect(result.current.rate.busy).toBe(true);
    act(() => release());
    await waitFor(() => expect(result.current.rate.busy).toBe(false));
    await waitFor(() => expect(result.current.rating).toBe(3)); // confirmed by the refetch
    expect(putBookRating).toHaveBeenCalledWith('b', 3);
    expect(toast).not.toHaveBeenCalled();
  });

  it('clears with 0 via DELETE', async () => {
    const { result } = renderHook(
      () => ({ rating: useBookRating({ id: 'a' }), rate: useRateBook({ id: 'a' }) }),
      { wrapper },
    );
    await waitFor(() => expect(result.current.rating).toBe(4));
    act(() => result.current.rate.rate(0));
    await waitFor(() => expect(result.current.rating).toBe(0)); // optimistic
    act(() => release());
    await waitFor(() => expect(result.current.rate.busy).toBe(false));
    await waitFor(() => expect(result.current.rating).toBe(0));
    expect(deleteBookRating).toHaveBeenCalledWith('a');
  });

  it('rolls back and toasts when the server refuses', async () => {
    vi.mocked(putBookRating).mockRejectedValue(new Error('500'));
    const { result } = renderHook(
      () => ({ rating: useBookRating({ id: 'a' }), rate: useRateBook({ id: 'a' }) }),
      { wrapper },
    );
    await waitFor(() => expect(result.current.rating).toBe(4));
    act(() => result.current.rate.rate(1));
    await waitFor(() => expect(result.current.rate.busy).toBe(false));
    expect(client.getQueryData(BOOK_RATINGS_KEY)).toEqual({ a: 4 });
    await waitFor(() => expect(result.current.rating).toBe(4));
    expect(toast).toHaveBeenCalledWith("Couldn't save your rating");
  });
});
