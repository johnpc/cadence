import { fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { QueryClient } from '@tanstack/react-query';
import { renderWithProviders } from '../../test/renderWithProviders';
import { DiscoverPlaylistPage } from './DiscoverPlaylistPage';
import { markPlaylistFollowing, resetDiscoverOverrides } from './discoverOverrides';
import type { DiscoverPlaylist, PlaylistCoverage } from './discoverTypes';

vi.mock('../flags', () => ({ isExtensionEnabled: () => true }));
vi.mock('../../features/shell/useEffectiveOffline', () => ({ useEffectiveOffline: () => false }));
vi.mock('../../features/toast/useToast', () => ({ useToast: () => vi.fn() }));
vi.mock('./discoverApi', () => ({ getPlaylistCoverage: vi.fn(), fetchDiscoverPlaylist: vi.fn() }));
vi.mock('../deezer/deezerApi', () => ({ importDeezerPlaylist: vi.fn() }));
vi.mock('./addToCadence', () => ({ addArtistToCadence: vi.fn() }));
const push = vi.hoisted(() => vi.fn());
vi.mock('react-router-dom', async () => ({
  ...(await vi.importActual<typeof import('react-router-dom')>('react-router-dom')),
  useHistory: () => ({ push }),
  useParams: () => ({ deezerId: '42' }),
}));
import { fetchDiscoverPlaylist, getPlaylistCoverage } from './discoverApi';
import { importDeezerPlaylist } from '../deezer/deezerApi';
import { addArtistToCadence } from './addToCadence';

const playlist: DiscoverPlaylist = {
  DeezerId: '42',
  Title: 'Late Night Hits',
  Picture: 'http://img/p.jpg',
  TrackCount: 3,
  Creator: 'Deezer Editors',
  Following: false,
  JellyfinPlaylistId: null,
};
const coverage: PlaylistCoverage = {
  DeezerId: '42',
  Total: 3,
  OnCadence: 1,
  MissingArtists: ['Ghost Choir'],
  Tracks: [
    {
      Title: 'Love in Stereo',
      Artist: 'Lovelight Parade',
      Album: 'Neon Letters',
      Availability: 'OnCadence',
      ItemId: 'i1',
    },
    {
      Title: 'Fog',
      Artist: 'Ghost Choir',
      Album: null,
      Availability: 'NotOnCadence',
      ItemId: null,
    },
    {
      Title: 'Mist',
      Artist: 'Ghost Choir',
      Album: 'Haze',
      Availability: 'NotOnCadence',
      ItemId: null,
    },
  ],
};

function seeded() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(['discover', 'playlists', ''], [playlist]);
  return client;
}

afterEach(() => {
  vi.resetAllMocks();
  resetDiscoverOverrides();
});

describe('DiscoverPlaylistPage', () => {
  it('hero + status + Follow, then tracks with marks and the missing artists', async () => {
    vi.mocked(getPlaylistCoverage).mockResolvedValue(coverage);
    renderWithProviders(<DiscoverPlaylistPage />, { client: seeded() });
    expect(screen.getByTestId('discover-playlist-title')).toHaveTextContent('Late Night Hits');
    expect(screen.getByText('by Deezer Editors')).toBeInTheDocument();
    expect(screen.getByTestId('discover-playlist-kicker')).toHaveTextContent(
      'Deezer playlist · 3 songs',
    );
    await waitFor(() =>
      expect(screen.getByTestId('discover-playlist-status')).toHaveTextContent(
        '1 of 3 songs on Cadence now',
      ),
    );
    expect(screen.getByTestId('discover-playlist-action')).toHaveTextContent('Follow and sync');
    const marks = screen.getAllByTestId('discover-track-mark').map((m) => m.textContent);
    expect(marks).toEqual(['On Cadence', 'Syncs in later', 'Syncs in later']);
    expect(screen.getByText('Lovelight Parade · Neon Letters')).toBeInTheDocument();
    expect(screen.getByTestId('discover-missing')).toHaveTextContent('Ghost Choir');
  });

  it('Follow imports it and the page flips to In Your Library → Open', async () => {
    vi.mocked(getPlaylistCoverage).mockResolvedValue(coverage);
    vi.mocked(importDeezerPlaylist).mockResolvedValue({
      PlaylistId: 'jf-9',
      PlaylistName: 'Late Night Hits',
      AddedCount: 1,
      TotalCount: 3,
      MissingArtists: [],
    });
    renderWithProviders(<DiscoverPlaylistPage />, { client: seeded() });
    await waitFor(() =>
      expect(screen.getByTestId('discover-playlist-action')).toHaveTextContent('Follow'),
    );
    fireEvent.click(screen.getByTestId('discover-playlist-action'));
    await waitFor(() =>
      expect(screen.getByTestId('discover-playlist-kicker')).toHaveTextContent('In Your Library'),
    );
    expect(importDeezerPlaylist).toHaveBeenCalledWith('42');
    fireEvent.click(screen.getByTestId('discover-playlist-action'));
    expect(push).toHaveBeenCalledWith('/playlist/jf-9');
  });

  it('adding a missing artist flips its row to Being added', async () => {
    vi.mocked(getPlaylistCoverage).mockResolvedValue(coverage);
    vi.mocked(addArtistToCadence).mockResolvedValue('Adding Ghost Choir to Cadence');
    renderWithProviders(<DiscoverPlaylistPage />, { client: seeded() });
    const add = await screen.findByTestId('discover-missing-add');
    fireEvent.click(add);
    await waitFor(() => expect(screen.getByTestId('discover-missing-adding')).toBeInTheDocument());
    expect(addArtistToCadence).toHaveBeenCalledWith('Ghost Choir');
  });

  it('a cold deep link fetches the playlist by id for its title, and an already-followed one opens', async () => {
    markPlaylistFollowing('42', 'jf-1');
    vi.mocked(fetchDiscoverPlaylist).mockResolvedValue(playlist);
    vi.mocked(getPlaylistCoverage).mockResolvedValue({ ...coverage, Tracks: [] });
    renderWithProviders(<DiscoverPlaylistPage />);
    await waitFor(() =>
      expect(screen.getByTestId('discover-playlist-title')).toHaveTextContent('Late Night Hits'),
    );
    expect(screen.getByText('by Deezer Editors')).toBeInTheDocument();
    expect(screen.getByTestId('discover-playlist-kicker')).toHaveTextContent('In Your Library');
    await waitFor(() =>
      expect(screen.getByTestId('load-empty')).toHaveTextContent('No songs to show'),
    );
    expect(fetchDiscoverPlaylist).toHaveBeenCalledWith('42');
    fireEvent.click(screen.getByTestId('discover-playlist-action'));
    expect(push).toHaveBeenCalledWith('/playlist/jf-1');
  });

  it('a cached playlist never asks the server for it by id', async () => {
    vi.mocked(getPlaylistCoverage).mockResolvedValue(coverage);
    renderWithProviders(<DiscoverPlaylistPage />, { client: seeded() });
    await screen.findByTestId('discover-missing');
    expect(fetchDiscoverPlaylist).not.toHaveBeenCalled();
  });

  it('a playlist Deezer no longer has shows Playlist not found, whatever coverage did', async () => {
    vi.mocked(fetchDiscoverPlaylist).mockResolvedValue(null);
    vi.mocked(getPlaylistCoverage).mockRejectedValue(new Error('404'));
    renderWithProviders(<DiscoverPlaylistPage />);
    await waitFor(() =>
      expect(screen.getByTestId('load-empty')).toHaveTextContent('Playlist not found'),
    );
    expect(screen.queryByTestId('discover-playlist-title')).not.toBeInTheDocument();
    expect(screen.queryByTestId('load-error')).not.toBeInTheDocument();
  });
});
