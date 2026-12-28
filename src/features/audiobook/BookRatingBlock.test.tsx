import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const rate = vi.fn();
let rating = 0;
let enabled = true;
vi.mock('./useBookRatings', () => ({
  useBookRatingsEnabled: () => enabled,
  useBookRating: () => rating,
  useRateBook: () => ({ rate, busy: false }),
}));

import { BookRatingBlock } from './BookRatingBlock';
import { ratePromptStore } from './ratePromptStore';
import { renderWithProviders } from '../../test/renderWithProviders';
import type { Book } from './groupBooks';
import type { JellyfinItem } from '../../lib/jellyfinTypes';

const book: Book = {
  id: 'b',
  title: 'Dune',
  book: { Id: 'b', Name: 'Dune', Type: 'AudioBook' } as JellyfinItem,
  parts: [],
};

beforeEach(() => {
  vi.clearAllMocks();
  rating = 0;
  enabled = true;
  ratePromptStore.set(null);
});
afterEach(() => ratePromptStore.set(null));

describe('BookRatingBlock', () => {
  it('renders nothing when the server has no ratings plugin', () => {
    enabled = false;
    renderWithProviders(<BookRatingBlock book={book} />);
    expect(screen.queryByTestId('book-rating')).not.toBeInTheDocument();
  });

  it('shows "Your rating", the stars and a privacy hint when unrated', () => {
    renderWithProviders(<BookRatingBlock book={book} />);
    expect(screen.getByTestId('book-rating')).toHaveTextContent('Your rating');
    expect(screen.getByRole('radiogroup', { name: 'Rate this book' })).toBeInTheDocument();
    expect(screen.getByTestId('book-rating-hint')).toHaveTextContent('Only you see this');
  });

  it('reads the rating back and offers to clear it', () => {
    rating = 4;
    renderWithProviders(<BookRatingBlock book={book} />);
    expect(screen.getByTestId('star-rating')).toHaveAttribute('data-value', '4');
    expect(screen.getByTestId('book-rating-hint')).toHaveTextContent(
      '4 of 5 · pick the same star again to clear',
    );
  });

  it('rates through the hook when a star is tapped', async () => {
    renderWithProviders(<BookRatingBlock book={book} />);
    await userEvent.click(screen.getByTestId('star-5'));
    expect(rate).toHaveBeenCalledWith(5);
  });

  it('invites a rating once after this book was marked finished, until rated or left', async () => {
    const { unmount } = renderWithProviders(<BookRatingBlock book={book} />);
    act(() => ratePromptStore.set('b'));
    expect(screen.getByTestId('book-rating')).toHaveClass('book-rating--prompt');
    expect(screen.getByTestId('book-rating')).toHaveTextContent('Finished — rate it?');
    await userEvent.click(screen.getByTestId('star-4'));
    expect(ratePromptStore.get()).toBeNull();
    expect(screen.getByTestId('book-rating')).not.toHaveClass('book-rating--prompt');
    act(() => ratePromptStore.set('b'));
    unmount();
    expect(ratePromptStore.get()).toBeNull();
  });

  it('does not prompt for another book, nor when the book is already rated', () => {
    rating = 3;
    renderWithProviders(<BookRatingBlock book={book} />);
    act(() => ratePromptStore.set('b'));
    expect(screen.getByTestId('book-rating')).not.toHaveClass('book-rating--prompt');
    rating = 0;
    act(() => ratePromptStore.set('other'));
    expect(screen.getByTestId('book-rating')).not.toHaveClass('book-rating--prompt');
  });
});
