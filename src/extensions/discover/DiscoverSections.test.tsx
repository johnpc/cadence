import { screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '../../test/renderWithProviders';
import type { AddActions } from './ArtistCard';
import type { FollowActions } from './PlaylistCard';
import { NewReleasesSection, PlaylistsSection, TrendingSection } from './DiscoverSections';
import type { DiscoverAlbum, DiscoverArtist, DiscoverPlaylist } from './discoverTypes';

vi.mock('../flags', () => ({ isExtensionEnabled: () => true }));
vi.mock('../../features/shell/useEffectiveOffline', () => ({ useEffectiveOffline: () => false }));
vi.mock('../../features/player/usePlayItem', () => ({ usePlayItem: () => vi.fn() }));
vi.mock('./discoverApi', () => ({
  getTrending: vi.fn(),
  getNewReleases: vi.fn(),
  getDiscoverPlaylists: vi.fn(),
  getPlaylistCoverage: vi.fn(),
}));
import * as api from './discoverApi';

const artist: DiscoverArtist = {
  DeezerId: 'd1',
  Name: 'Ada Vance',
  Picture: null,
  Availability: 'OnCadence',
  JellyfinArtistId: 'jf-1',
};
const album: DiscoverAlbum = {
  DeezerId: 'a1',
  Title: 'Saltwater',
  Artist: 'The Tidal Room',
  Cover: null,
  ReleaseDate: '2026-12-01',
  Availability: 'NotOnCadence',
  JellyfinAlbumId: null,
  JellyfinArtistId: null,
};
const playlist: DiscoverPlaylist = {
  DeezerId: '42',
  Title: 'Hits',
  Picture: null,
  TrackCount: 3,
  Creator: null,
  Following: true,
  JellyfinPlaylistId: 'jf-9',
};
const add: AddActions = {
  addArtist: vi.fn(),
  addAlbum: vi.fn(),
  lookForAlbum: vi.fn(),
  busy: () => false,
};
const follow: FollowActions = { follow: vi.fn(), isFollowing: () => false };

afterEach(() => {
  vi.resetAllMocks();
});

describe('Discover sections', () => {
  it('Trending shows an artists row and an albums row under one headline', async () => {
    vi.mocked(api.getTrending).mockResolvedValue({ Artists: [artist], Albums: [album] });
    renderWithProviders(<TrendingSection add={add} />);
    expect(
      screen.getByRole('heading', { level: 2, name: 'Trending on Deezer' }),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByTestId('discover-trending-artists')).toBeInTheDocument(),
    );
    expect(screen.getByTestId('discover-trending-albums')).toBeInTheDocument();
    expect(screen.getAllByTestId('discover-card')).toHaveLength(2);
  });

  it('Trending empty says Deezer is not answering', async () => {
    vi.mocked(api.getTrending).mockResolvedValue({ Artists: [], Albums: [] });
    renderWithProviders(<TrendingSection add={add} />);
    await waitFor(() =>
      expect(screen.getByTestId('load-empty')).toHaveTextContent('Deezer isn’t answering'),
    );
  });

  it('New releases lists albums, and tells a user with no liked artists what to do', async () => {
    vi.mocked(api.getNewReleases).mockResolvedValue({ Albums: [album], FollowedArtists: 4 });
    const { unmount } = renderWithProviders(<NewReleasesSection add={add} />);
    await waitFor(() =>
      expect(screen.getByTestId('discover-card')).toHaveAttribute('data-name', 'Saltwater'),
    );
    unmount();
    vi.mocked(api.getNewReleases).mockResolvedValue({ Albums: [], FollowedArtists: 0 });
    renderWithProviders(<NewReleasesSection add={add} />);
    await waitFor(() =>
      expect(screen.getByTestId('load-empty')).toHaveTextContent('Like some artists'),
    );
  });

  it('New releases with liked artists but nothing recent says so', async () => {
    vi.mocked(api.getNewReleases).mockResolvedValue({ Albums: [], FollowedArtists: 2 });
    renderWithProviders(<NewReleasesSection add={add} />);
    await waitFor(() =>
      expect(screen.getByTestId('load-empty')).toHaveTextContent('Nothing new just yet'),
    );
  });

  it('Playlists to follow lists the charted playlists', async () => {
    vi.mocked(api.getDiscoverPlaylists).mockResolvedValue([playlist]);
    renderWithProviders(<PlaylistsSection follow={follow} />);
    await waitFor(() =>
      expect(screen.getByTestId('discover-card')).toHaveAttribute('data-name', 'Hits'),
    );
    expect(api.getDiscoverPlaylists).toHaveBeenCalledWith('');
  });
});
