import { fireEvent, screen } from '@testing-library/react';
import { useLocation } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '../../../test/renderWithProviders';
import { resetDiscoverOverrides } from '../discoverOverrides';
import { BookCard, type BookActions } from './BookCard';
import { markBookAdding } from './bookOverrides';
import { HARBOR_WINDS, SALT_ROAD } from './testBooks';
import type { AddBookActions } from './useAddBook';

let shelfOn = false;
let shelved = false;
const shelfToggle = vi.fn();
vi.mock('../../../features/bookshelf/useBookShelf', () => ({
  useBookShelfEnabled: () => shelfOn,
  useShelfToggle: () => ({ shelved, toggle: shelfToggle, busy: false }),
}));
vi.mock('../../../features/bookshelf/useShelfBookId', () => ({
  useShelfBookId: (id: string | null) => id,
}));

function Where() {
  const { pathname } = useLocation();
  return <p data-testid="where">{pathname}</p>;
}

function actions(addState: BookActions['addState'] = 'enabled'): BookActions {
  const add = { open: vi.fn(), close: vi.fn(), pick: vi.fn(), sheet: null, grab: { kind: 'idle' } };
  return { add: add as unknown as AddBookActions, addState };
}

afterEach(() => resetDiscoverOverrides());

describe('BookCard', () => {
  it('a book not on Cadence: kicker, author, meta, status and Add opens the sheet', () => {
    const a = actions();
    renderWithProviders(<BookCard book={SALT_ROAD} context="trending" actions={a} />);
    const card = screen.getByTestId('discover-card');
    expect(card).toHaveAttribute('data-kind', 'book');
    expect(screen.getByTestId('discover-kicker')).toHaveTextContent('Trending on Hardcover');
    expect(screen.getByText('Mira Castellan')).toBeInTheDocument();
    expect(screen.getByTestId('discover-meta')).toHaveTextContent('10h 30m · ★ 4.4 · 16k readers');
    expect(screen.getByTestId('discover-status')).toHaveTextContent('Not on Cadence yet');
    fireEvent.click(screen.getByTestId('discover-action'));
    expect(a.add.open).toHaveBeenCalledWith(SALT_ROAD);
  });

  it('the title opens the book’s own Discover page, carrying the book', () => {
    renderWithProviders(
      <>
        <BookCard book={SALT_ROAD} context="search" actions={actions()} />
        <Where />
      </>,
    );
    fireEvent.click(screen.getByTestId('discover-card-open'));
    expect(screen.getByTestId('where')).toHaveTextContent('/discover/books/hc%3A101');
  });

  it('a book on Cadence opens its library page', () => {
    renderWithProviders(
      <>
        <BookCard book={HARBOR_WINDS} context="trending" actions={actions()} />
        <Where />
      </>,
    );
    expect(screen.getByTestId('discover-kicker')).toHaveTextContent('Trending on Open Library');
    expect(screen.queryByTestId('discover-meta')).toBeNull();
    expect(screen.getByTestId('discover-action')).toHaveTextContent('Open');
    fireEvent.click(screen.getByTestId('discover-action'));
    expect(screen.getByTestId('where')).toHaveTextContent('/audiobook/harbor-winds-abcdef12');
  });

  it('with a bookshelf, a book on Cadence offers Add to bookshelf, then says it is on yours', () => {
    shelfOn = true;
    renderWithProviders(<BookCard book={HARBOR_WINDS} context="trending" actions={actions()} />);
    expect(screen.getByTestId('discover-status')).toHaveTextContent('Already on Cadence');
    expect(screen.getByTestId('discover-action')).toHaveTextContent('Add to bookshelf');
    fireEvent.click(screen.getByTestId('discover-action'));
    expect(shelfToggle).toHaveBeenCalled();
    shelved = true;
    renderWithProviders(<BookCard book={HARBOR_WINDS} context="trending" actions={actions()} />);
    expect(screen.getAllByTestId('discover-status')[1]).toHaveTextContent('On your bookshelf');
    expect(screen.getAllByTestId('discover-action')[1]).toHaveTextContent('Open');
    shelfOn = false;
    shelved = false;
  });

  it('while BookGrab is unwell the button reads Can’t add right now and is disabled', () => {
    const a = actions('disabled');
    renderWithProviders(<BookCard book={SALT_ROAD} context="new" actions={a} />);
    const button = screen.getByTestId('discover-action');
    expect(button).toHaveTextContent('Can’t add right now');
    expect(button).toBeDisabled();
    expect(screen.getByTestId('discover-status')).toHaveTextContent('Not on Cadence yet');
  });

  it('a book added this session shows the badge, whatever the server said', () => {
    markBookAdding(SALT_ROAD.Title, SALT_ROAD.Author);
    renderWithProviders(<BookCard book={SALT_ROAD} context="trending" actions={actions()} />);
    expect(screen.getByTestId('discover-status')).toHaveTextContent('Being added to Cadence');
    expect(screen.getByTestId('discover-badge')).toBeVisible();
    expect(screen.queryByTestId('discover-action')).toBeNull();
  });
});
