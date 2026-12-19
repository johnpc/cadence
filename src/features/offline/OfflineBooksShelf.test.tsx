import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('../audiobook/BookRow', () => ({
  BookRow: ({ book }: { book: { title: string } }) => (
    <div data-testid="book-row">{book.title}</div>
  ),
}));
import { OfflineBooksShelf } from './OfflineBooksShelf';
import { renderWithProviders } from '../../test/renderWithProviders';
import type { Book } from '../audiobook/groupBooks';

const book = (id: string): Book => ({ id, title: id, book: { Id: id } as never, parts: [] });

describe('OfflineBooksShelf', () => {
  it('renders nothing with no books', () => {
    const { container } = renderWithProviders(<OfflineBooksShelf books={[]} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('shows up to three books and no Show all when they all fit', () => {
    renderWithProviders(<OfflineBooksShelf books={[book('A'), book('B')]} />);
    expect(screen.getByTestId('offline-books-shelf')).toBeInTheDocument();
    expect(screen.getAllByTestId('book-row')).toHaveLength(2);
    expect(screen.queryByTestId('shelf-see-all')).not.toBeInTheDocument();
  });

  it('caps at three and links to the Books tab when there are more', () => {
    renderWithProviders(<OfflineBooksShelf books={[book('A'), book('B'), book('C'), book('D')]} />);
    expect(screen.getAllByTestId('book-row').map((r) => r.textContent)).toEqual(['A', 'B', 'C']);
    expect(screen.getByTestId('shelf-see-all')).toHaveAttribute('href', '/audiobooks');
  });
});
