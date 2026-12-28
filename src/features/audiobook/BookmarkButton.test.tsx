import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

const capture = vi.fn();
let available = true;
vi.mock('./useCaptureBookmark', () => ({
  useCaptureBookmark: () => (available ? capture : null),
}));
import { BookmarkButton } from './BookmarkButton';
import { BookmarkHereButton } from './BookmarkHereButton';
import type { Book } from './groupBooks';
import type { JellyfinItem } from '../../lib/jellyfinTypes';

const book: Book = {
  id: 'p1',
  title: 'Harbor Winds',
  book: { Id: 'p1', Name: 'Harbor Winds', Type: 'AudioBook' } as JellyfinItem,
  parts: [{ Id: 'p1', Name: 'Harbor Winds', Type: 'AudioBook' } as JellyfinItem],
};

describe('BookmarkButton / BookmarkHereButton', () => {
  it('render nothing when there is nothing to bookmark', () => {
    available = false;
    render(
      <>
        <BookmarkButton />
        <BookmarkHereButton book={book} />
      </>,
    );
    expect(screen.queryByTestId('bookmark-now')).toBeNull();
    expect(screen.queryByTestId('book-bookmark-here')).toBeNull();
  });

  it('capture the moment in one tap, each from its own place', async () => {
    available = true;
    render(
      <>
        <BookmarkButton />
        <BookmarkHereButton book={book} />
      </>,
    );
    await userEvent.click(screen.getByTestId('bookmark-now'));
    await userEvent.click(screen.getByTestId('book-bookmark-here'));
    expect(capture).toHaveBeenCalledTimes(2);
    expect(screen.getAllByLabelText('Bookmark this moment')).toHaveLength(2);
  });
});
