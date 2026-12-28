import { act, renderHook } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../lib/jellyfinPlayed', () => ({ markPlayed: vi.fn(), unmarkPlayed: vi.fn() }));
const toast = vi.fn();
vi.mock('../toast/useToast', () => ({ useToast: () => toast }));

import { unmarkPlayed } from '../../lib/jellyfinPlayed';
import { isProgressCleared, settleProgressCleared } from '../../lib/progressGuard';
import { stubPlayer } from '../../test/renderWithProviders';
import { PlayerContext } from '../player/PlayerContext';
import { useClearProgress } from './useClearProgress';
import type { Book } from './groupBooks';
import type { JellyfinItem } from '../../lib/jellyfinTypes';

const part = (id: string): JellyfinItem => ({ Id: id, Name: id, Type: 'AudioBook' });
const book: Book = { id: 'a', title: 'B', book: part('a'), parts: [part('a'), part('b')] };

function setup(current: JellyfinItem | null) {
  const client = new QueryClient();
  const invalidate = vi.spyOn(client, 'invalidateQueries');
  const player = stubPlayer({ current });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>
      <PlayerContext.Provider value={player}>{children}</PlayerContext.Provider>
    </QueryClientProvider>
  );
  const { result } = renderHook(() => useClearProgress(book), { wrapper });
  return { clear: () => act(() => result.current()), player, invalidate };
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(unmarkPlayed).mockResolvedValue(undefined);
});

describe('useClearProgress', () => {
  it('resets every part and refreshes the book lists, leaving other playback alone', async () => {
    const { clear, player, invalidate } = setup(part('song'));
    await clear();
    expect(vi.mocked(unmarkPlayed).mock.calls).toEqual([['a'], ['b']]);
    expect(invalidate.mock.calls.map((c) => c[0]?.queryKey)).toEqual([
      ['audiobooks'],
      ['audiobooks-resumable'],
    ]);
    expect(player.stop).not.toHaveBeenCalled();
  });

  it('stops the player when it holds the book, and clears again once that session settles', async () => {
    const { clear, player, invalidate } = setup(part('b'));
    await clear();
    expect(player.stop).toHaveBeenCalledOnce();
    expect(isProgressCleared('b')).toBe(true);
    vi.mocked(unmarkPlayed).mockClear();
    invalidate.mockClear();
    await settleProgressCleared('b');
    expect(vi.mocked(unmarkPlayed).mock.calls).toEqual([['b']]);
    expect(invalidate).toHaveBeenCalledTimes(2);
  });

  it('says so when the server refuses, and drops the note', async () => {
    vi.mocked(unmarkPlayed).mockRejectedValue(new Error('500'));
    const { clear } = setup(part('a'));
    await clear();
    expect(toast).toHaveBeenCalledWith("Couldn't clear progress");
    expect(isProgressCleared('a')).toBe(false);
  });
});
