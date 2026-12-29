import { screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '../../test/renderWithProviders';
import type { AddActions } from './ArtistCard';
import type { FollowActions } from './PlaylistCard';
import { DiscoverSearchResults } from './DiscoverSearchResults';

const flags = vi.hoisted(() => ({ requests: true }));
vi.mock('../flags', () => ({
  isExtensionEnabled: (id: string) => (id === 'requests' ? flags.requests : true),
}));
vi.mock('../../features/shell/useEffectiveOffline', () => ({ useEffectiveOffline: () => false }));
vi.mock('./discoverApi', () => ({ getDiscoverPlaylists: vi.fn(), getPlaylistCoverage: vi.fn() }));
vi.mock('./discoverSearch', () => ({ searchDiscoverArtists: vi.fn() }));
import * as api from './discoverApi';
import { searchDiscoverArtists } from './discoverSearch';

const add: AddActions = {
  addArtist: vi.fn(),
  addAlbum: vi.fn(),
  lookForAlbum: vi.fn(),
  busy: () => false,
};
const follow: FollowActions = { follow: vi.fn(), isFollowing: () => false };

afterEach(() => {
  vi.resetAllMocks();
  flags.requests = true;
});

describe('DiscoverSearchResults', () => {
  it('shows matching artists (decorated) and playlists', async () => {
    vi.mocked(searchDiscoverArtists).mockResolvedValue([
      {
        DeezerId: 'mb-1',
        Name: 'Ada Vance',
        Picture: null,
        Availability: 'OnCadence',
        JellyfinArtistId: 'jf',
      },
    ]);
    vi.mocked(api.getDiscoverPlaylists).mockResolvedValue([
      {
        DeezerId: '1',
        Title: 'Ada Mix',
        Picture: null,
        TrackCount: 9,
        Creator: null,
        Following: true,
        JellyfinPlaylistId: 'p',
      },
    ]);
    renderWithProviders(<DiscoverSearchResults query="ada" add={add} follow={follow} />);
    await waitFor(() => expect(screen.getAllByTestId('discover-card')).toHaveLength(2));
    expect(screen.getByTestId('discover-artist-results')).toHaveTextContent('Already on Cadence');
    expect(screen.getByTestId('discover-playlist-results')).toHaveTextContent('Ada Mix');
  });

  it('says when nothing matches, naming the query', async () => {
    vi.mocked(searchDiscoverArtists).mockResolvedValue([]);
    vi.mocked(api.getDiscoverPlaylists).mockResolvedValue([]);
    renderWithProviders(<DiscoverSearchResults query="zzz" add={add} follow={follow} />);
    await waitFor(() => expect(screen.getAllByTestId('load-empty')).toHaveLength(2));
    expect(screen.getByText('No artists match “zzz”')).toBeInTheDocument();
    expect(screen.getByText('No Deezer playlists match “zzz”')).toBeInTheDocument();
  });

  it('has no Artists section where the Lidarr proxy is off', async () => {
    flags.requests = false;
    vi.mocked(api.getDiscoverPlaylists).mockResolvedValue([]);
    renderWithProviders(<DiscoverSearchResults query="ada" add={add} follow={follow} />);
    await waitFor(() =>
      expect(screen.getByTestId('discover-playlist-results')).toBeInTheDocument(),
    );
    expect(screen.queryByTestId('discover-artist-results')).toBeNull();
    expect(searchDiscoverArtists).not.toHaveBeenCalled();
  });
});
