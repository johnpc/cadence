import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../lib/jellyfinPlayed', () => ({ markPlayed: vi.fn(), unmarkPlayed: vi.fn() }));
vi.mock('../../lib/haptics', () => ({ tap: vi.fn() }));
const toast = vi.fn();
vi.mock('../toast/useToast', () => ({ useToast: () => toast }));

import { markPlayed, unmarkPlayed } from '../../lib/jellyfinPlayed';
import { useFinishedToggle } from './useFinishedToggle';
import { ratePromptStore } from './ratePromptStore';
import type { Book } from './groupBooks';
import type { JellyfinItem } from '../../lib/jellyfinTypes';

const part = (id: string, played?: boolean): JellyfinItem =>
  ({ Id: id, Name: id, Type: 'AudioBook', UserData: { Played: played } }) as JellyfinItem;
const book = (parts: JellyfinItem[]): Book => ({
  id: parts[0].Id,
  title: 'B',
  book: parts[0],
  parts,
});

let client: QueryClient;
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={client}>{children}</QueryClientProvider>
);

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(markPlayed).mockResolvedValue(undefined);
  vi.mocked(unmarkPlayed).mockResolvedValue(undefined);
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
});

describe('useFinishedToggle', () => {
  it('seeds from the parts: finished only when every part is played', () => {
    expect(
      renderHook(() => useFinishedToggle(book([part('a', true), part('b')])), { wrapper }).result
        .current.finished,
    ).toBe(false);
    expect(
      renderHook(() => useFinishedToggle(book([part('a', true), part('b', true)])), { wrapper })
        .result.current.finished,
    ).toBe(true);
  });

  it('marks every part played and refreshes the book lists', async () => {
    const spy = vi.spyOn(client, 'invalidateQueries');
    const { result } = renderHook(() => useFinishedToggle(book([part('a'), part('b')])), {
      wrapper,
    });
    act(() => result.current.toggle());
    expect(result.current.finished).toBe(true); // optimistic
    await waitFor(() => expect(result.current.busy).toBe(false));
    expect(markPlayed).toHaveBeenCalledWith('a');
    expect(markPlayed).toHaveBeenCalledWith('b');
    // Finishing invites a rating on the book's page (once, while unrated).
    expect(ratePromptStore.get()).toBe('a');
    expect(spy.mock.calls.map((c) => c[0]?.queryKey)).toEqual([
      ['audiobooks'],
      ['audiobooks-resumable'],
    ]);
  });

  it('clears the played flag on every part when already finished', async () => {
    ratePromptStore.set('a');
    const { result } = renderHook(() => useFinishedToggle(book([part('a', true)])), { wrapper });
    act(() => result.current.toggle());
    await waitFor(() => expect(result.current.busy).toBe(false));
    expect(unmarkPlayed).toHaveBeenCalledWith('a');
    expect(result.current.finished).toBe(false);
    // Un-finishing withdraws this book's own rating invitation…
    expect(ratePromptStore.get()).toBeNull();
  });

  it('un-finishing one book never clears another book’s pending rating invitation', async () => {
    ratePromptStore.set('other');
    const { result } = renderHook(() => useFinishedToggle(book([part('a', true)])), { wrapper });
    act(() => result.current.toggle());
    await waitFor(() => expect(result.current.busy).toBe(false));
    expect(ratePromptStore.get()).toBe('other');
    ratePromptStore.set(null);
  });

  it('rolls back and toasts when the server says no', async () => {
    vi.mocked(markPlayed).mockRejectedValue(new Error('500'));
    const { result } = renderHook(() => useFinishedToggle(book([part('a')])), { wrapper });
    act(() => result.current.toggle());
    await waitFor(() => expect(result.current.finished).toBe(false));
    expect(toast).toHaveBeenCalledWith("Couldn't mark as finished");
  });

  it('re-seeds when the book changes under the control', () => {
    const { result, rerender } = renderHook((b: Book) => useFinishedToggle(b), {
      wrapper,
      initialProps: book([part('a')]),
    });
    expect(result.current.finished).toBe(false);
    rerender(book([part('z', true)]));
    expect(result.current.finished).toBe(true);
  });
});
