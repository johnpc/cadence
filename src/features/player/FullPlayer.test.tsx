import { screen, fireEvent, createEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { FullPlayer } from './FullPlayer';
import type { PlayerContextValue } from './types';
import type { JellyfinItem } from '../../lib/jellyfinTypes';
import { renderWithProviders, stubPlayer } from '../../test/renderWithProviders';

// The lyrics sheet fetches lazily when opened; stub the source so no real
// network fires from this render.
// The chapter/book bars load lazily in the app (entry-chunk budget). Here they're
// rendered eagerly: two lazy chunks resolving in the same jsdom render (these bars
// and the read-along sheet) left vite-node's module loader spinning until the
// worker ran out of heap. The lazy wrapper itself has its own test.
vi.mock('../audiobook/LazyAudiobookScrubbers', async () => {
  const m = await import('../audiobook/AudiobookScrubbers');
  return { LazyAudiobookScrubbers: m.AudiobookScrubbers };
});
// Same for the "…" menu, lazy in the app for the same budget.
vi.mock('./LazyNowPlayingMenu', async () => {
  const m = await import('./NowPlayingMenu');
  return { LazyNowPlayingMenu: m.NowPlayingMenu };
});
vi.mock('../../lib/jellyfinLyrics', () => ({ getLyrics: vi.fn().mockResolvedValue([]) }));
vi.mock('../playlists/playlistsApi', () => ({
  usePlaylists: () => ({ playlists: [] }),
  useAddToPlaylist: () => ({ mutate: vi.fn() }),
}));

// IonModal's real present/dismiss uses a "framework delegate" that jsdom can't
// satisfy; render its children inline when open so we test our content only.
vi.mock('@ionic/react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@ionic/react')>();
  return {
    ...actual,
    IonModal: ({ isOpen, children }: { isOpen: boolean; children: ReactNode }) =>
      isOpen ? <div>{children}</div> : null,
  };
});

const song: JellyfinItem = { Id: 's1', Name: 'Full Song', Type: 'Audio', Artists: ['Band'] };

function ctx(overrides: Partial<PlayerContextValue> = {}): PlayerContextValue {
  return stubPlayer({
    current: song,
    isPlaying: true,
    canNext: true,
    canPrev: true,
    ...overrides,
  });
}

const renderPlayer = (value: PlayerContextValue) =>
  renderWithProviders(<FullPlayer open onClose={vi.fn()} />, {
    player: value,
    progress: { position: 30, duration: 200 },
  });

// jsdom's PointerEvent ignores clientX/Y from fireEvent init; define them on the
// event before dispatch so the gesture handlers see a real delta.
function drag(testid: string, from: [number, number], to: [number, number]) {
  const el = screen.getByTestId(testid);
  const down = createEvent.pointerDown(el);
  Object.defineProperty(down, 'clientX', { value: from[0] });
  Object.defineProperty(down, 'clientY', { value: from[1] });
  fireEvent(el, down);
  const up = createEvent.pointerUp(el);
  Object.defineProperty(up, 'clientX', { value: to[0] });
  Object.defineProperty(up, 'clientY', { value: to[1] });
  fireEvent(el, up);
}

const swipeArt = (fromX: number, toX: number) => drag('full-player-art', [fromX, 200], [toX, 205]);

describe('FullPlayer', () => {
  it('shows the current track and transport controls', async () => {
    renderPlayer(ctx());
    expect(screen.getByText('Full Song')).toBeInTheDocument();
    expect(screen.getByText('Band')).toBeInTheDocument();
  });

  it('drives play, next, prev, and shuffle', async () => {
    const toggle = vi.fn();
    const next = vi.fn();
    const prev = vi.fn();
    const toggleShuffle = vi.fn();
    renderPlayer(ctx({ toggle, next, prev, toggleShuffle }));
    await userEvent.click(screen.getByTestId('full-player-toggle'));
    await userEvent.click(screen.getByTestId('full-player-next'));
    await userEvent.click(screen.getByTestId('full-player-prev'));
    await userEvent.click(screen.getByTestId('full-player-shuffle'));
    expect(toggle).toHaveBeenCalledOnce();
    expect(next).toHaveBeenCalledOnce();
    expect(prev).toHaveBeenCalledOnce();
    expect(toggleShuffle).toHaveBeenCalledOnce();
  });

  it('renders the position and duration times', async () => {
    renderPlayer(ctx());
    expect(screen.getByText('0:30')).toBeInTheDocument();
    expect(screen.getByText('3:20')).toBeInTheDocument();
  });

  it('music gets the speed pill between the times, driving the music speed', async () => {
    const player = ctx({ rate: 1.25 });
    renderPlayer(player);
    const pill = screen.getByTestId('full-player-speed');
    expect(pill).toHaveTextContent('1.25×');
    expect(pill.closest('.fullplayer__times')).not.toBeNull();
    await userEvent.click(pill);
    await userEvent.click(
      screen.getAllByTestId('full-player-speed-option').find((o) => o.textContent === '2×')!,
    );
    expect(player.setRate).toHaveBeenCalledWith(2);
  });

  it('cycles repeat and opens the queue', async () => {
    const cycleRepeat = vi.fn();
    renderPlayer(ctx({ cycleRepeat, repeat: 'one' }));
    await userEvent.click(screen.getByTestId('full-player-repeat'));
    expect(cycleRepeat).toHaveBeenCalledOnce();
    await userEvent.click(screen.getByTestId('full-player-queue'));
    expect(await screen.findByTestId('queue-view')).toBeInTheDocument();
  });

  it('adjusts volume via the slider', async () => {
    const setVolume = vi.fn();
    renderPlayer(ctx({ volume: 1, setVolume }));
    const slider = screen.getByTestId('full-player-volume');
    const { fireEvent } = await import('@testing-library/react');
    fireEvent.change(slider, { target: { value: '0.4' } });
    expect(setVolume).toHaveBeenCalledWith(0.4);
  });

  it('offers Read along for an audiobook only when the server bridges to Storyteller', async () => {
    const book: JellyfinItem = { Id: 'b1', Name: 'Book', Type: 'AudioBook' };
    window.__CADENCE_CONFIG__ = { storyteller: true };
    const { unmount } = renderPlayer(ctx({ current: book }));
    await userEvent.click(screen.getByTestId('full-player-readalong'));
    expect(await screen.findByTestId('readalong-sheet')).toBeInTheDocument();
    unmount();
    delete window.__CADENCE_CONFIG__;
    renderPlayer(ctx({ current: book }));
    expect(screen.queryByTestId('full-player-readalong')).toBeNull();
  });

  it('shows chapter + book progress for an audiobook instead of the music scrubber', async () => {
    const book: JellyfinItem = {
      Id: 'b1',
      Name: 'Harbor Winds',
      Album: 'Harbor Winds',
      Type: 'AudioBook',
      RunTimeTicks: 2_000_000_000,
    };
    renderPlayer(ctx({ current: book }));
    expect(await screen.findByTestId('book-progress-label')).toHaveTextContent(/^Book$/);
    expect(screen.getByTestId('full-player-song-link')).toHaveTextContent('Harbor Winds');
    expect(screen.queryByRole('slider', { name: 'Seek' })).toBeNull();
  });

  it("an audiobook gets the speed pill (no slider) and its title without ' - A Novel'", async () => {
    const book: JellyfinItem = {
      Id: 'b2',
      Name: 'The Institute - A Novel',
      Album: 'The Institute - A Novel',
      Type: 'AudioBook',
      RunTimeTicks: 2_000_000_000,
    };
    const player = ctx({ current: book });
    renderPlayer(player);
    expect(screen.getByTestId('full-player-song-link')).toHaveTextContent(/^The Institute$/);
    expect(screen.queryByTestId('speed-slider')).toBeNull();
    await userEvent.click(screen.getByTestId('full-player-speed'));
    await userEvent.click(
      screen.getAllByTestId('full-player-speed-option').find((o) => o.textContent === '1.5×')!,
    );
    expect(player.setRate).toHaveBeenCalledWith(1.5);
  });

  it('opens the lyrics sheet', async () => {
    renderPlayer(ctx());
    await userEvent.click(screen.getByTestId('full-player-lyrics'));
    expect(await screen.findByTestId('lyrics-sheet')).toBeInTheDocument();
  });

  it('skips to the next track when the art is swiped left', async () => {
    const next = vi.fn();
    renderPlayer(ctx({ next }));
    swipeArt(200, 100);
    expect(next).toHaveBeenCalledOnce();
  });

  it('goes to the previous track when the art is swiped right', async () => {
    const prev = vi.fn();
    renderPlayer(ctx({ prev }));
    swipeArt(100, 200);
    expect(prev).toHaveBeenCalledOnce();
  });

  it('does not skip past the end of the queue on swipe', async () => {
    const next = vi.fn();
    renderPlayer(ctx({ next, canNext: false }));
    swipeArt(200, 100);
    expect(next).not.toHaveBeenCalled();
  });

  it('closes when the top grabber is swiped down', async () => {
    const onClose = vi.fn();
    renderWithProviders(<FullPlayer open onClose={onClose} />, {
      player: ctx(),
      progress: { position: 30, duration: 200 },
    });
    drag('full-player-grab', [150, 60], [155, 200]);
    expect(onClose).toHaveBeenCalledOnce();
  });
});
