import { fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '../../test/renderWithProviders';
import { PlaylistCard, type FollowActions } from './PlaylistCard';
import { markPlaylistFollowing, resetDiscoverOverrides } from './discoverOverrides';
import type { DiscoverPlaylist } from './discoverTypes';

const flags = vi.hoisted(() => ({ deezerImport: true }));
vi.mock('../flags', () => ({
  isExtensionEnabled: (id: string) => id === 'deezerImport' && flags.deezerImport,
}));
const push = vi.hoisted(() => vi.fn());
vi.mock('react-router-dom', async () => ({
  ...(await vi.importActual<typeof import('react-router-dom')>('react-router-dom')),
  useHistory: () => ({ push }),
}));
vi.mock('./discoverApi', () => ({ getPlaylistCoverage: vi.fn() }));
import { getPlaylistCoverage } from './discoverApi';

const playlist: DiscoverPlaylist = {
  DeezerId: '42',
  Title: 'Late Night Hits',
  Picture: null,
  TrackCount: 40,
  Creator: 'Deezer Editors',
  Following: false,
  JellyfinPlaylistId: null,
};

function follow(busy = false): FollowActions {
  return { follow: vi.fn(), isFollowing: () => busy };
}

afterEach(() => {
  vi.clearAllMocks();
  flags.deezerImport = true;
  resetDiscoverOverrides();
});

describe('PlaylistCard', () => {
  it('learns its coverage once in view and offers Follow and sync', async () => {
    vi.mocked(getPlaylistCoverage).mockResolvedValue({
      DeezerId: '42',
      Total: 40,
      OnCadence: 12,
      MissingArtists: [],
      Tracks: [],
    });
    const f = follow();
    renderWithProviders(<PlaylistCard playlist={playlist} follow={f} />);
    expect(screen.getByTestId('discover-kicker')).toHaveTextContent('Deezer playlist · 40 songs');
    expect(screen.getByText('by Deezer Editors')).toBeInTheDocument();
    expect(screen.getByTestId('discover-status')).toHaveTextContent('Checking what’s on Cadence…');
    await waitFor(() =>
      expect(screen.getByTestId('discover-status')).toHaveTextContent(
        '12 of 40 songs on Cadence now',
      ),
    );
    expect(screen.getByTestId('discover-action')).toHaveTextContent('Follow and sync');
    fireEvent.click(screen.getByTestId('discover-action'));
    expect(f.follow).toHaveBeenCalledWith('42');
    fireEvent.click(screen.getByTestId('discover-card-open'));
    expect(push).toHaveBeenCalledWith('/discover/playlist/42', { playlist });
  });

  it('a followed playlist (server or this session) skips coverage and opens in Your Library', () => {
    markPlaylistFollowing('42', 'jf-9');
    renderWithProviders(<PlaylistCard playlist={playlist} follow={follow()} />);
    expect(getPlaylistCoverage).not.toHaveBeenCalled();
    expect(screen.getByTestId('discover-kicker')).toHaveTextContent('In Your Library');
    expect(screen.getByTestId('discover-status')).toHaveTextContent('Kept in sync with Deezer');
    fireEvent.click(screen.getByTestId('discover-action'));
    expect(push).toHaveBeenCalledWith('/playlist/jf-9');
  });

  it('is busy while following; hides Follow where Deezer import is off', () => {
    vi.mocked(getPlaylistCoverage).mockResolvedValue({
      DeezerId: '42',
      Total: 40,
      OnCadence: 0,
      MissingArtists: [],
      Tracks: [],
    });
    const { unmount } = renderWithProviders(
      <PlaylistCard playlist={playlist} follow={follow(true)} />,
    );
    expect(screen.getByTestId('discover-action')).toBeDisabled();
    unmount();
    flags.deezerImport = false;
    renderWithProviders(<PlaylistCard playlist={playlist} follow={follow()} />);
    expect(screen.queryByTestId('discover-action')).toBeNull();
  });
});
