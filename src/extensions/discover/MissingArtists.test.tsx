import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AddActions } from './ArtistCard';
import { MissingArtists } from './MissingArtists';
import { markArtistAdding, resetDiscoverOverrides } from './discoverOverrides';

const flags = vi.hoisted(() => ({ requests: true }));
vi.mock('../flags', () => ({ isExtensionEnabled: () => flags.requests }));

function actions(busy = false): AddActions {
  return { addArtist: vi.fn(), addAlbum: vi.fn(), lookForAlbum: vi.fn(), busy: () => busy };
}

afterEach(() => {
  resetDiscoverOverrides();
  flags.requests = true;
});

describe('MissingArtists', () => {
  it('lists each artist with Add to Cadence; an added one reads Being added', () => {
    const add = actions();
    markArtistAdding('Ghost Choir');
    render(<MissingArtists names={['Ghost Choir', 'Neon Letters']} add={add} />);
    expect(screen.getByRole('heading', { level: 2, name: 'Missing artists' })).toBeInTheDocument();
    expect(screen.getAllByTestId('discover-missing-row')).toHaveLength(2);
    expect(screen.getByTestId('discover-missing-adding')).toHaveTextContent('Being added');
    fireEvent.click(screen.getByTestId('discover-missing-add'));
    expect(add.addArtist).toHaveBeenCalledWith('Neon Letters');
  });

  it('is busy while adding, and absent with nothing missing or without the Lidarr proxy', () => {
    const { unmount, container } = render(<MissingArtists names={['A']} add={actions(true)} />);
    expect(screen.getByTestId('discover-missing-add')).toBeDisabled();
    unmount();
    const empty = render(<MissingArtists names={[]} add={actions()} />);
    expect(empty.container).toBeEmptyDOMElement();
    empty.unmount();
    flags.requests = false;
    render(<MissingArtists names={['A']} add={actions()} />);
    expect(container).toBeEmptyDOMElement();
  });
});
