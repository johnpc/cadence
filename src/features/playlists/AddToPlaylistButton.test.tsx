import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { JellyfinItem } from '../../lib/jellyfinTypes';

vi.mock('../../lib/jellyfinPlaylists', () => ({
  getPlaylists: vi.fn().mockResolvedValue([]),
  createPlaylist: vi.fn(),
  createPlaylistWithItems: vi.fn().mockResolvedValue('new1'),
  getPlaylistItems: vi.fn(),
  addToPlaylist: vi.fn().mockResolvedValue(undefined),
}));
vi.mock('./playlistsApi', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./playlistsApi')>();
  return {
    ...actual,
    usePlaylists: () => ({ playlists: [{ Id: 'pl1', Name: 'Chill', Type: 'Playlist' }] }),
  };
});
// The picker is a lazy modal; stand in an inline version that exposes its three
// outcomes (pick, create-with-name, open-prompt) as plain buttons.
vi.mock('./LazyPlaylistPicker', () => ({
  LazyPlaylistPicker: ({
    open,
    playlists,
    onPick,
    onNew,
  }: {
    open: boolean;
    playlists: JellyfinItem[];
    onPick: (p: JellyfinItem) => void;
    onNew: (name?: string) => void;
  }) =>
    open ? (
      <div data-testid="playlist-picker">
        {playlists.map((p) => (
          <button key={p.Id} onClick={() => onPick(p)}>
            {p.Name}
          </button>
        ))}
        <button onClick={() => onNew('Typed Name')}>Create “Typed Name”</button>
        <button onClick={() => onNew()}>New playlist</button>
      </div>
    ) : null,
}));
// Render the action sheet's buttons and the alert inline (jsdom has no overlays).
vi.mock('@ionic/react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@ionic/react')>();
  return {
    ...actual,
    IonActionSheet: ({
      isOpen,
      buttons,
    }: {
      isOpen: boolean;
      buttons: { text: string; handler?: () => void }[];
    }) =>
      isOpen ? (
        <div>
          {buttons.map((b) => (
            <button key={b.text} onClick={b.handler}>
              {b.text}
            </button>
          ))}
        </div>
      ) : null,
    IonAlert: ({ isOpen, header }: { isOpen: boolean; header: string }) =>
      isOpen ? <div data-testid="name-prompt">{header}</div> : null,
  };
});
import { AddToPlaylistButton } from './AddToPlaylistButton';
import { addToPlaylist, createPlaylistWithItems } from '../../lib/jellyfinPlaylists';
import { renderWithProviders } from '../../test/renderWithProviders';

const track: JellyfinItem = { Id: 't1', Name: 'x', Type: 'Audio' };

async function openPicker() {
  await userEvent.click(screen.getByTestId('add-to-playlist'));
  await userEvent.click(screen.getByText('Add to playlist…'));
  expect(await screen.findByTestId('playlist-picker')).toBeInTheDocument();
}

describe('AddToPlaylistButton', () => {
  afterEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it('renders the add-to-playlist trigger', () => {
    renderWithProviders(<AddToPlaylistButton track={track} />);
    expect(screen.getByTestId('add-to-playlist')).toBeInTheDocument();
  });

  it('"Add to playlist…" opens the picker; picking a playlist adds the track to it', async () => {
    renderWithProviders(<AddToPlaylistButton track={track} />);
    await openPicker();
    await userEvent.click(screen.getByText('Chill'));
    await waitFor(() => expect(addToPlaylist).toHaveBeenCalledWith('pl1', 't1'));
    // The picked playlist is remembered so it bubbles up next time.
    expect(localStorage.getItem('cadence.recent-playlist-adds')).toContain('pl1');
  });

  it('"Create “name”" makes the playlist with the track in one step, no prompt', async () => {
    renderWithProviders(<AddToPlaylistButton track={track} />);
    await openPicker();
    await userEvent.click(screen.getByText('Create “Typed Name”'));
    await waitFor(() => expect(createPlaylistWithItems).toHaveBeenCalledWith('Typed Name', ['t1']));
    expect(screen.queryByTestId('name-prompt')).toBeNull();
  });

  it('"New playlist" without a typed name opens the name prompt', async () => {
    renderWithProviders(<AddToPlaylistButton track={track} />);
    await openPicker();
    await userEvent.click(screen.getByText('New playlist'));
    expect(await screen.findByTestId('name-prompt')).toHaveTextContent('New playlist');
    expect(createPlaylistWithItems).not.toHaveBeenCalled();
  });
});
