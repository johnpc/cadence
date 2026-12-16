import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { FullPlayerAlbum } from './FullPlayerAlbum';
import { renderWithProviders } from '../../test/renderWithProviders';
import type { JellyfinItem } from '../../lib/jellyfinTypes';

const song: JellyfinItem = {
  Id: 's1',
  Name: 'A Song',
  Type: 'Audio',
  Album: 'Neon Letters',
  AlbumId: 'al1',
  ProductionYear: 2021,
};

describe('FullPlayerAlbum', () => {
  it('links the album name to its page and follows it with the release year', () => {
    renderWithProviders(<FullPlayerAlbum track={song} onNavigate={vi.fn()} />);
    const line = screen.getByTestId('full-player-album');
    expect(line).toHaveTextContent('Neon Letters · 2021');
    expect(screen.getByRole('link', { name: 'Neon Letters' })).toHaveAttribute(
      'href',
      '/album/al1',
    );
  });

  it('closes the player when the album link is tapped', () => {
    const onNavigate = vi.fn();
    renderWithProviders(<FullPlayerAlbum track={song} onNavigate={onNavigate} />);
    screen.getByRole('link', { name: 'Neon Letters' }).click();
    expect(onNavigate).toHaveBeenCalled();
  });

  it('renders plain text when the album has no id', () => {
    renderWithProviders(
      <FullPlayerAlbum track={{ ...song, AlbumId: undefined }} onNavigate={vi.fn()} />,
    );
    const line = screen.getByTestId('full-player-album');
    expect(line).toHaveTextContent('Neon Letters · 2021');
    expect(line.querySelector('a')).toBeNull();
  });

  it('shows only the year when the album is unknown', () => {
    renderWithProviders(
      <FullPlayerAlbum
        track={{ ...song, Album: undefined, AlbumId: undefined }}
        onNavigate={vi.fn()}
      />,
    );
    expect(screen.getByTestId('full-player-album')).toHaveTextContent('2021');
  });

  it('renders nothing for audiobooks, trackless players, or tracks with no album and no year', () => {
    const { unmount } = renderWithProviders(
      <FullPlayerAlbum track={{ ...song, Type: 'AudioBook' }} onNavigate={vi.fn()} />,
    );
    expect(screen.queryByTestId('full-player-album')).not.toBeInTheDocument();
    unmount();
    renderWithProviders(<FullPlayerAlbum track={null} onNavigate={vi.fn()} />);
    expect(screen.queryByTestId('full-player-album')).not.toBeInTheDocument();
    renderWithProviders(
      <FullPlayerAlbum track={{ Id: 'x', Name: 'X', Type: 'Audio' }} onNavigate={vi.fn()} />,
    );
    expect(screen.queryByTestId('full-player-album')).not.toBeInTheDocument();
  });
});
