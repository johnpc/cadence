import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('./useChapters', () => ({
  useChapters: vi.fn(() => ({ chapters: [], isLoading: false })),
}));
vi.mock('../../lib/haptics', () => ({ tap: vi.fn() }));
const toast = vi.fn();
vi.mock('../toast/useToast', () => ({ useToast: () => toast }));
const add = vi.fn();
vi.mock('./useBookBookmarks', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./useBookBookmarks')>()),
  useBookmarkMutations: () => ({ add, setNote: vi.fn(), remove: vi.fn() }),
}));

import { PlayerContext } from '../player/PlayerContext';
import { PlayerProgressContext } from '../player/PlayerProgressContext';
import { markConfigHydrated } from '../../lib/pluginConfigHydration';
import { stubPlayer } from '../../test/renderWithProviders';
import type { JellyfinItem } from '../../lib/jellyfinTypes';
import type { PlayerContextValue } from '../player/types';
import { bookmarkEditorStore } from './bookmarkEditorStore';
import { useCaptureBookmark } from './useCaptureBookmark';

const T = 10_000_000;
const part = (id: string, i: number, s: number): JellyfinItem =>
  ({
    Id: id,
    Name: 'Harbor Winds',
    Type: 'AudioBook',
    Album: 'Harbor Winds',
    IndexNumber: i,
    RunTimeTicks: s * T,
  }) as JellyfinItem;
const p1 = part('p1', 1, 200);
const p2 = part('p2', 2, 300);
const client = new QueryClient();

function render(
  player: PlayerContextValue,
  position = 0,
  forBook?: { id: string; parts: { Id: string }[] },
) {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>
      <PlayerContext.Provider value={player}>
        <PlayerProgressContext.Provider value={{ position, duration: 300, phase: 'known' }}>
          {children}
        </PlayerProgressContext.Provider>
      </PlayerContext.Provider>
    </QueryClientProvider>
  );
  return renderHook(() => useCaptureBookmark(forBook), { wrapper }).result;
}

beforeEach(() => {
  vi.clearAllMocks();
  window.__CADENCE_CONFIG__ = { bookBookmarks: true };
  markConfigHydrated();
  bookmarkEditorStore.set(null);
});
afterEach(() => {
  delete window.__CADENCE_CONFIG__;
});

describe('useCaptureBookmark', () => {
  it('is unavailable without the plugin, for music, and for a different book', () => {
    const playing = stubPlayer({ current: p2, queue: [p1, p2] });
    window.__CADENCE_CONFIG__ = {};
    expect(render(playing).current).toBeNull();
    window.__CADENCE_CONFIG__ = { bookBookmarks: true };
    const song = { Id: 's', Name: 'Song', Type: 'Audio' } as JellyfinItem;
    expect(render(stubPlayer({ current: song })).current).toBeNull();
    expect(render(playing, 0, { id: 'other', parts: [{ Id: 'o1' }] }).current).toBeNull();
    expect(render(playing, 0, { id: 'p1', parts: [p1, p2] }).current).not.toBeNull();
  });

  it('saves the live moment in one tap and offers "Add note" on the toast', async () => {
    const saved = {
      Id: 'srv',
      ItemId: 'p1',
      PartId: 'p2',
      PositionSeconds: 42,
      GlobalSeconds: 242,
      Chapter: 'Part 2 of 2',
      Note: null,
      CreatedAt: '',
    };
    add.mockResolvedValue(saved);
    const result = render(stubPlayer({ current: p2, queue: [p1, p2] }), 42);
    act(() => result.current?.());
    expect(add).toHaveBeenCalledWith({
      PartId: 'p2',
      PositionSeconds: 42,
      GlobalSeconds: 242,
      Chapter: 'Part 2 of 2',
    });
    await waitFor(() => expect(toast).toHaveBeenCalled());
    const [message, action] = toast.mock.calls[0] as [
      string,
      { label: string; onPress: () => void },
    ];
    expect(message).toBe('Bookmarked at 4:02 · Part 2 of 2');
    expect(action.label).toBe('Add note');
    action.onPress();
    expect(bookmarkEditorStore.get()).toEqual({ bookId: 'p1', bookmark: saved });
  });

  it('stays quiet when the save failed (the mutation already toasted)', async () => {
    add.mockResolvedValue(null);
    const result = render(stubPlayer({ current: p1, queue: [p1, p2] }), 10);
    await act(async () => result.current?.());
    expect(toast).not.toHaveBeenCalled();
  });
});
