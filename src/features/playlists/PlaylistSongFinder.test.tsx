import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('../search/searchSource', () => ({ searchSource: vi.fn() }));
vi.mock('../../lib/jellyfinPlaylists', () => ({
  addToPlaylist: vi.fn().mockResolvedValue(undefined),
}));
// IonSearchbar's custom event doesn't fire in jsdom; render a plain input.
vi.mock('@ionic/react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@ionic/react')>();
  return {
    ...actual,
    IonSearchbar: ({
      value,
      onIonInput,
      placeholder,
      'data-testid': testId,
    }: {
      value: string;
      onIonInput: (e: { detail: { value: string } }) => void;
      placeholder: string;
      'data-testid': string;
    }) => (
      <input
        data-testid={testId}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onIonInput({ detail: { value: e.target.value } })}
      />
    ),
  };
});

import { searchSource } from '../search/searchSource';
import { addToPlaylist } from '../../lib/jellyfinPlaylists';
import { PlaylistSongFinder } from './PlaylistSongFinder';
import { ToastContext } from '../toast/ToastContext';
import type { JellyfinItem } from '../../lib/jellyfinTypes';

const song = (id: string, name: string): JellyfinItem => ({ Id: id, Name: name, Type: 'Audio' });

function renderFinder(tracks: JellyfinItem[], toast = vi.fn()) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <ToastContext.Provider value={toast}>
        <MemoryRouter>
          <PlaylistSongFinder playlistId="p1" playlistName="Test" tracks={tracks} />
        </MemoryRouter>
      </ToastContext.Provider>
    </QueryClientProvider>,
  );
  return toast;
}

afterEach(() => {
  vi.resetAllMocks();
  localStorage.clear();
});

describe('PlaylistSongFinder', () => {
  it('is open with an invitation on an empty playlist', () => {
    renderFinder([]);
    expect(screen.getByText("Let's find something for your playlist")).toBeInTheDocument();
    expect(screen.getByTestId('playlist-finder-search')).toBeInTheDocument();
  });

  it('folds to an "Add songs" button on a playlist that has songs, and opens on tap', async () => {
    renderFinder([song('have', 'Have it')]);
    expect(screen.queryByTestId('playlist-finder')).not.toBeInTheDocument();
    await userEvent.click(screen.getByTestId('playlist-finder-open'));
    expect(screen.getByTestId('playlist-finder')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Add songs' })).toBeInTheDocument();
  });

  it('searches as you type and adds a hit to THIS playlist, flipping it to a check', async () => {
    vi.mocked(searchSource).mockResolvedValue([
      song('s1', 'Love Song'),
      { Id: 'al', Name: 'Love Album', Type: 'MusicAlbum' },
    ]);
    const toast = renderFinder([]);
    await userEvent.type(screen.getByTestId('playlist-finder-search'), 'love');
    expect(await screen.findByText('Love Song')).toBeInTheDocument();
    expect(screen.queryByText('Love Album')).not.toBeInTheDocument();
    expect(searchSource).toHaveBeenCalledWith('love', 30);
    await userEvent.click(screen.getByRole('button', { name: 'Add Love Song' }));
    await waitFor(() => expect(addToPlaylist).toHaveBeenCalledWith('p1', 's1'));
    await waitFor(() => expect(toast).toHaveBeenCalledWith('Added to Test'));
    expect(screen.getByRole('button', { name: 'Love Song is in this playlist' })).toBeDisabled();
    // The hit stays listed (and the box keeps its term) so you can keep adding.
    expect(screen.getByTestId('playlist-finder-search')).toHaveValue('love');
  });

  it('marks a hit already in the playlist with a check instead of hiding it', async () => {
    vi.mocked(searchSource).mockResolvedValue([song('have', 'Have it')]);
    renderFinder([song('have', 'Have it')]);
    await userEvent.click(screen.getByTestId('playlist-finder-open'));
    await userEvent.type(screen.getByTestId('playlist-finder-search'), 'have');
    expect(
      await screen.findByRole('button', { name: 'Have it is in this playlist' }),
    ).toBeDisabled();
  });

  it('restores the Add button and toasts when the add fails', async () => {
    vi.mocked(searchSource).mockResolvedValue([song('s1', 'Love Song')]);
    vi.mocked(addToPlaylist).mockRejectedValue(new Error('401'));
    const toast = renderFinder([]);
    await userEvent.type(screen.getByTestId('playlist-finder-search'), 'love');
    await userEvent.click(await screen.findByRole('button', { name: 'Add Love Song' }));
    await waitFor(() => expect(toast).toHaveBeenCalledWith("Couldn't add to Test"));
    expect(screen.getByRole('button', { name: 'Add Love Song' })).toBeEnabled();
  });

  it('says so when a term matches no songs, and when the search fails', async () => {
    vi.mocked(searchSource).mockResolvedValue([]);
    renderFinder([]);
    await userEvent.type(screen.getByTestId('playlist-finder-search'), 'zzz');
    expect(await screen.findByTestId('playlist-finder-empty')).toHaveTextContent('zzz');
    vi.mocked(searchSource).mockRejectedValue(new Error('boom'));
    await userEvent.type(screen.getByTestId('playlist-finder-search'), 'y');
    expect(await screen.findByTestId('playlist-finder-error')).toBeInTheDocument();
  });
});
