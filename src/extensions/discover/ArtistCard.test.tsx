import { fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '../../test/renderWithProviders';
import { ArtistCard, type AddActions } from './ArtistCard';
import { markArtistAdding, resetDiscoverOverrides } from './discoverOverrides';
import type { DiscoverArtist } from './discoverTypes';

const flags = vi.hoisted(() => ({ requests: true }));
vi.mock('../flags', () => ({
  isExtensionEnabled: (id: string) => id === 'requests' && flags.requests,
}));
const push = vi.hoisted(() => vi.fn());
vi.mock('react-router-dom', async () => ({
  ...(await vi.importActual<typeof import('react-router-dom')>('react-router-dom')),
  useHistory: () => ({ push }),
}));

const artist: DiscoverArtist = {
  DeezerId: 'd1',
  Name: 'Ada Vance',
  Picture: null,
  Availability: 'NotOnCadence',
  JellyfinArtistId: null,
};

function actions(): AddActions {
  return { addArtist: vi.fn(), addAlbum: vi.fn(), lookForAlbum: vi.fn(), busy: () => false };
}

afterEach(() => {
  vi.clearAllMocks();
  flags.requests = true;
  resetDiscoverOverrides();
});

describe('ArtistCard', () => {
  it('not on Cadence → Add to Cadence adds the artist', () => {
    const add = actions();
    renderWithProviders(<ArtistCard artist={artist} context="trending" add={add} />);
    expect(screen.getByTestId('discover-kicker')).toHaveTextContent('Trending on Deezer');
    expect(screen.getByTestId('discover-status')).toHaveTextContent('Not on Cadence yet');
    fireEvent.click(screen.getByTestId('discover-action'));
    expect(add.addArtist).toHaveBeenCalledWith('Ada Vance');
    // Nothing to open yet: the title is plain text.
    expect(screen.queryByTestId('discover-card-open')).toBeNull();
  });

  it('on Cadence → Open goes to the artist page (title too)', () => {
    const on = { ...artist, Availability: 'OnCadence' as const, JellyfinArtistId: 'jf-1' };
    renderWithProviders(<ArtistCard artist={on} context="search" add={actions()} />);
    expect(screen.getByTestId('discover-kicker')).toHaveTextContent('Artist');
    fireEvent.click(screen.getByTestId('discover-action'));
    fireEvent.click(screen.getByTestId('discover-card-open'));
    expect(push).toHaveBeenCalledTimes(2);
    expect(push).toHaveBeenCalledWith('/artist/jf-1');
  });

  it('flips to Being added after this session added it', () => {
    markArtistAdding('ada vance');
    renderWithProviders(<ArtistCard artist={artist} context="trending" add={actions()} />);
    expect(screen.getByTestId('discover-status')).toHaveTextContent('Being added to Cadence');
    expect(screen.getByTestId('discover-badge')).toBeInTheDocument();
  });

  it('hides Add where the Lidarr proxy is off', () => {
    flags.requests = false;
    renderWithProviders(<ArtistCard artist={artist} context="trending" add={actions()} />);
    expect(screen.queryByTestId('discover-action')).toBeNull();
    expect(screen.getByTestId('discover-status')).toHaveTextContent('Not on Cadence yet');
  });
});
