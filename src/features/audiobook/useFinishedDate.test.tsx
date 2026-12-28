import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../lib/jellyfinPlayed', () => ({ markPlayed: vi.fn(), unmarkPlayed: vi.fn() }));
const toast = vi.fn();
vi.mock('../toast/useToast', () => ({ useToast: () => toast }));

import { markPlayed } from '../../lib/jellyfinPlayed';
import { useFinishedDate } from './useFinishedDate';
import type { Book } from './groupBooks';
import type { JellyfinItem } from '../../lib/jellyfinTypes';

const part = (id: string): JellyfinItem =>
  ({ Id: id, Name: id, Type: 'AudioBook', UserData: { Played: true } }) as JellyfinItem;
const book: Book = { id: 'a', title: 'B', book: part('a'), parts: [part('a'), part('b')] };

let client: QueryClient;
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={client}>{children}</QueryClientProvider>
);

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(markPlayed).mockResolvedValue(undefined);
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
});

describe('useFinishedDate', () => {
  it('re-stamps every part with the chosen day (noon UTC) and refreshes the lists', async () => {
    const spy = vi.spyOn(client, 'invalidateQueries');
    const { result } = renderHook(() => useFinishedDate(book), { wrapper });
    let outcome = '';
    act(() => {
      outcome = result.current.setDay('2026-12-01');
    });
    expect(outcome).toBe('saved');
    await waitFor(() => expect(spy).toHaveBeenCalled());
    const noon = new Date(2026, 11, 1, 12).toISOString();
    expect(markPlayed).toHaveBeenCalledWith('a', noon);
    expect(markPlayed).toHaveBeenCalledWith('b', noon);
    expect(spy.mock.calls.map((c) => c[0]?.queryKey)).toEqual([
      ['audiobooks'],
      ['audiobooks-resumable'],
    ]);
    expect(toast).not.toHaveBeenCalled();
  });

  it('toasts when the server refuses, and still refreshes the lists', async () => {
    vi.mocked(markPlayed).mockRejectedValue(new Error('500'));
    const spy = vi.spyOn(client, 'invalidateQueries');
    const { result } = renderHook(() => useFinishedDate(book), { wrapper });
    act(() => result.current.setDay('2026-12-01'));
    await waitFor(() => expect(toast).toHaveBeenCalledWith("Couldn't change the finish date"));
    expect(spy).toHaveBeenCalledWith({ queryKey: ['audiobooks'] });
  });

  it('refuses a future or incomplete day up front, without touching the server', () => {
    const { result } = renderHook(() => useFinishedDate(book), { wrapper });
    let outcome = '';
    act(() => {
      outcome = result.current.setDay('2099-12-31');
    });
    expect(outcome).toBe('rejected');
    act(() => {
      outcome = result.current.setDay('2026-12');
    });
    expect(outcome).toBe('rejected');
    expect(toast).toHaveBeenCalledWith("A finish date can't be in the future");
    expect(markPlayed).not.toHaveBeenCalled();
  });
});
