import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderWithProviders, stubPlayer } from '../../test/renderWithProviders';
import type { Book } from '../audiobook/groupBooks';
import type { JellyfinItem } from '../../lib/jellyfinTypes';

vi.mock('../audiobook/useBookScores', () => ({ useBookScore: () => null }));
import { AlsoOnCadence } from './AlsoOnCadence';

const book = (id: string): Book => {
  const p = { Id: id, Name: id, Type: 'AudioBook', AlbumArtist: 'A' } as JellyfinItem;
  return { id, book: p, title: id, parts: [p] };
};

describe('AlsoOnCadence', () => {
  it('renders nothing when there are no other matches', () => {
    renderWithProviders(<AlsoOnCadence books={[]} />, { player: stubPlayer() });
    expect(screen.queryByTestId('bookshelf-also-on-cadence')).toBeNull();
  });

  it('lists the other matches as addable rows under its heading', () => {
    renderWithProviders(<AlsoOnCadence books={[book('Zero Hour')]} />, { player: stubPlayer() });
    const section = screen.getByTestId('bookshelf-also-on-cadence');
    expect(section).toHaveTextContent('Also on Cadence');
    expect(screen.getByTestId('book-row-shelf')).toHaveAccessibleName(
      'Add Zero Hour to your bookshelf',
    );
  });
});
