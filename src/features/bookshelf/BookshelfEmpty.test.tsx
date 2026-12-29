import { screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { renderWithProviders } from '../../test/renderWithProviders';
import { BookshelfEmpty } from './BookshelfEmpty';

afterEach(() => {
  window.__CADENCE_CONFIG__ = {};
});

describe('BookshelfEmpty', () => {
  it('invites a new reader to Discover and to the whole catalog', () => {
    window.__CADENCE_CONFIG__ = { bookDiscover: true };
    renderWithProviders(<BookshelfEmpty catalogCount={219} />);
    expect(screen.getByTestId('bookshelf-empty')).toHaveTextContent(
      'You haven’t added any books to your bookshelf yet. Find great books on the Discover tab!',
    );
    expect(screen.getByTestId('bookshelf-discover-link')).toHaveAttribute(
      'href',
      '/discover/books',
    );
    const browse = screen.getByTestId('bookshelf-browse-cadence');
    expect(browse).toHaveTextContent('Browse everything on Cadence · 219 books');
    expect(browse).toHaveAttribute('href', '/audiobooks/cadence');
  });

  it('without Discover, points at the catalog alone', () => {
    renderWithProviders(<BookshelfEmpty catalogCount={1} />);
    expect(screen.queryByTestId('bookshelf-discover-link')).toBeNull();
    expect(screen.getByTestId('bookshelf-empty')).toHaveTextContent(
      'Browse everything on Cadence and add the ones you want.',
    );
    expect(screen.getByTestId('bookshelf-browse-cadence')).toHaveTextContent(
      'Browse everything on Cadence · 1 book',
    );
  });
});
