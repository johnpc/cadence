import { fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '../../test/renderWithProviders';
import type { AddActions } from './ArtistCard';
import { DiscoverAlbumCard } from './DiscoverAlbumCard';
import { markArtistAdding, resetDiscoverOverrides } from './discoverOverrides';
import type { DiscoverAlbum } from './discoverTypes';

const flags = vi.hoisted(() => ({ requests: true }));
vi.mock('../flags', () => ({
  isExtensionEnabled: (id: string) => id === 'requests' && flags.requests,
}));
const push = vi.hoisted(() => vi.fn());
vi.mock('react-router-dom', async () => ({
  ...(await vi.importActual<typeof import('react-router-dom')>('react-router-dom')),
  useHistory: () => ({ push }),
}));
const playItem = vi.hoisted(() => vi.fn());
vi.mock('../../features/player/usePlayItem', () => ({ usePlayItem: () => playItem }));

const album: DiscoverAlbum = {
  DeezerId: 'a1',
  Title: 'Love Letters EP',
  Artist: 'Ada Vance',
  Cover: null,
  ReleaseDate: '2026-12-12',
  Availability: 'NotOnCadence',
  JellyfinAlbumId: null,
  JellyfinArtistId: null,
};

function actions(busy = false): AddActions {
  return { addArtist: vi.fn(), addAlbum: vi.fn(), lookForAlbum: vi.fn(), busy: () => busy };
}

afterEach(() => {
  vi.clearAllMocks();
  flags.requests = true;
  resetDiscoverOverrides();
});

describe('DiscoverAlbumCard', () => {
  it('a new release not on Cadence → Add to Cadence adds the album (via its artist)', () => {
    const add = actions();
    renderWithProviders(<DiscoverAlbumCard album={album} context="new" add={add} />);
    expect(screen.getByTestId('discover-kicker')).toHaveTextContent(/^New release · /);
    expect(screen.getByTestId('discover-status')).toHaveTextContent(
      'adding it adds all of Ada Vance',
    );
    fireEvent.click(screen.getByTestId('discover-action'));
    expect(add.addAlbum).toHaveBeenCalledWith(album);
  });

  it('on Cadence → Play plays the album; the title opens it', () => {
    const on = { ...album, Availability: 'OnCadence' as const, JellyfinAlbumId: 'jf-al' };
    renderWithProviders(<DiscoverAlbumCard album={on} context="trending" add={actions()} />);
    expect(screen.getByTestId('discover-kicker')).toHaveTextContent('Trending on Deezer');
    fireEvent.click(screen.getByTestId('discover-action'));
    expect(playItem).toHaveBeenCalledWith({
      Id: 'jf-al',
      Name: 'Love Letters EP',
      Type: 'MusicAlbum',
    });
    fireEvent.click(screen.getByTestId('discover-card-open'));
    expect(push).toHaveBeenCalledWith('/album/jf-al');
  });

  it('artist tracked (server or this session) → Look for it now', () => {
    const add = actions();
    markArtistAdding('Ada Vance');
    renderWithProviders(<DiscoverAlbumCard album={album} context="new" add={add} />);
    expect(screen.getByTestId('discover-status')).toHaveTextContent('this album is on its way');
    fireEvent.click(screen.getByTestId('discover-action'));
    expect(add.lookForAlbum).toHaveBeenCalledWith(album);
  });

  it('busy while its artist is being worked on; Lidarr actions hidden without the proxy', () => {
    const { unmount } = renderWithProviders(
      <DiscoverAlbumCard album={album} context="new" add={actions(true)} />,
    );
    expect(screen.getByTestId('discover-action')).toBeDisabled();
    unmount();
    flags.requests = false;
    renderWithProviders(<DiscoverAlbumCard album={album} context="new" add={actions()} />);
    expect(screen.queryByTestId('discover-action')).toBeNull();
  });
});
