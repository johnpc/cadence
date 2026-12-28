import { render } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import type { ReactElement, ReactNode } from 'react';
import { vi } from 'vitest';
import { PlayerContext } from '../features/player/PlayerContext';
import {
  PlayerProgressContext,
  type PlayerProgress,
} from '../features/player/PlayerProgressContext';
import type { PlayerContextValue } from '../features/player/types';

/** A no-op player context for components that consume usePlayer in tests. */
export function stubPlayer(overrides: Partial<PlayerContextValue> = {}): PlayerContextValue {
  return {
    current: null,
    isPlaying: false,
    waiting: false,
    playbackFailed: false,
    shuffle: false,
    repeat: 'off',
    canNext: false,
    canPrev: false,
    queue: [],
    queueIndex: 0,
    playQueue: vi.fn(),
    playShuffled: vi.fn(),
    playNext: vi.fn(),
    addToQueue: vi.fn(),
    toggle: vi.fn(),
    next: vi.fn(),
    prev: vi.fn(),
    jumpTo: vi.fn(),
    removeFromQueue: vi.fn(),
    moveInQueue: vi.fn(),
    clearQueue: vi.fn(),
    stop: vi.fn(),
    seek: vi.fn(),
    toggleShuffle: vi.fn(),
    cycleRepeat: vi.fn(),
    sleep: { kind: 'off' },
    armSleep: vi.fn(),
    extendSleep: vi.fn(),
    volume: 1,
    setVolume: vi.fn(),
    rate: 1,
    setRate: vi.fn(),
    rates: { music: 1, audiobook: 1 },
    setRateFor: vi.fn(),
    ...overrides,
  };
}

/** Render a UI tree inside the providers most feature components need:
 * a fresh QueryClient, a router, and a (stubbable) PlayerContext. */
export function renderWithProviders(
  ui: ReactElement,
  {
    player,
    progress,
    route,
    client = new QueryClient({ defaultOptions: { queries: { retry: false } } }),
  }: {
    player?: PlayerContextValue;
    progress?: Omit<PlayerProgress, 'phase'> & Partial<Pick<PlayerProgress, 'phase'>>;
    route?: string;
    /** A pre-seeded QueryClient (e.g. with cached server state), else a fresh one. */
    client?: QueryClient;
  } = {},
) {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={route ? [route] : undefined}>
        <PlayerContext.Provider value={player ?? stubPlayer()}>
          <PlayerProgressContext.Provider
            value={{ position: 0, duration: 0, phase: 'known', ...progress }}
          >
            {children}
          </PlayerProgressContext.Provider>
        </PlayerContext.Provider>
      </MemoryRouter>
    </QueryClientProvider>
  );
  return render(ui, { wrapper });
}
