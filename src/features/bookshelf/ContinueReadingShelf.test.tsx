import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useLocation } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '../../test/renderWithProviders';
import type { JellyfinItem } from '../../lib/jellyfinTypes';

vi.mock('../audiobook/useAudiobookLibrary', () => ({ useAudiobookHighlights: vi.fn() }));
import { useAudiobookHighlights } from '../audiobook/useAudiobookLibrary';
import { ContinueReadingShelf } from './ContinueReadingShelf';
import { partFraction, readingBooks } from './continueReading';

const part = (id: string, album: string, over: Partial<JellyfinItem> = {}): JellyfinItem =>
  ({
    Id: id,
    Name: `${album} ${id}`,
    Type: 'AudioBook',
    Album: album,
    AlbumArtist: 'Author',
    RunTimeTicks: 1000,
    UserData: { PlaybackPositionTicks: 250 },
    ...over,
  }) as JellyfinItem;

function Where() {
  return <p data-testid="where">{useLocation().pathname}</p>;
}

afterEach(() => {
  vi.resetAllMocks();
});

describe('ContinueReadingShelf', () => {
  it('readingBooks keeps one card per book, first part listed wins', () => {
    const parts = [part('p2', 'Dune'), part('p1', 'Dune'), part('q', 'Emma')];
    expect(readingBooks(parts).map((p) => p.Id)).toEqual(['p2', 'q']);
    expect(readingBooks([{ Id: 'x', Name: 'Solo', Type: 'AudioBook' }]).length).toBe(1);
  });

  it('partFraction is the part’s saved share, 0 without a runtime', () => {
    expect(partFraction(part('p', 'D'))).toBe(0.25);
    expect(partFraction({ Id: 'x', Name: 'x', Type: 'AudioBook' })).toBe(0);
    expect(partFraction(part('p', 'D', { UserData: { PlaybackPositionTicks: 5000 } }))).toBe(1);
  });

  it('is hidden with nothing under way', () => {
    vi.mocked(useAudiobookHighlights).mockReturnValue([]);
    renderWithProviders(<ContinueReadingShelf />);
    expect(screen.queryByTestId('continue-reading-shelf')).toBeNull();
  });

  it('shows the books under way and opens one', async () => {
    vi.mocked(useAudiobookHighlights).mockReturnValue([part('p1', 'Dune')]);
    renderWithProviders(
      <>
        <ContinueReadingShelf />
        <Where />
      </>,
    );
    const shelf = screen.getByTestId('continue-reading-shelf');
    expect(shelf).toHaveTextContent('Continue reading');
    expect(shelf).toHaveTextContent('Dune');
    expect(screen.getByTestId('shelf-see-all')).toHaveAttribute('href', '/audiobooks');
    await userEvent.click(screen.getByTestId('reading-card-open'));
    expect(screen.getByTestId('where')).toHaveTextContent('/audiobook/dune-p1');
  });
});
