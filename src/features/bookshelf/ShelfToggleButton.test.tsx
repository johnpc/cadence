import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '../../test/renderWithProviders';

const toggle = vi.fn();
let shelved = false;
vi.mock('./useBookShelf', () => ({
  useShelfToggle: () => ({ shelved, toggle, busy: false }),
}));

import { ShelfToggleButton } from './ShelfToggleButton';

const book = { id: 'b', title: 'Dune' };

describe('ShelfToggleButton', () => {
  it('offers to add, then shows the book is on the shelf', async () => {
    shelved = false;
    const { unmount } = renderWithProviders(<ShelfToggleButton book={book} />);
    const btn = screen.getByTestId('book-shelf-toggle');
    expect(btn).toHaveAccessibleName('Add to your bookshelf');
    expect(btn).toHaveAttribute('aria-pressed', 'false');
    await userEvent.click(btn);
    expect(toggle).toHaveBeenCalled();
    unmount();
    shelved = true;
    renderWithProviders(<ShelfToggleButton book={book} />);
    expect(screen.getByTestId('book-shelf-toggle')).toHaveAccessibleName(
      'Remove from your bookshelf',
    );
  });

  it('names the book when it sits among other rows', () => {
    shelved = false;
    const { unmount } = renderWithProviders(<ShelfToggleButton book={book} named testId="row" />);
    expect(screen.getByTestId('row')).toHaveAccessibleName('Add Dune to your bookshelf');
    unmount();
    shelved = true;
    renderWithProviders(<ShelfToggleButton book={book} named testId="row" />);
    expect(screen.getByTestId('row')).toHaveAccessibleName('Remove Dune from your bookshelf');
  });
});
