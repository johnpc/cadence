import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

const toggle = vi.fn();
let state = { wanted: false, busy: false };
vi.mock('./useWantToReadToggle', () => ({ useWantToReadToggle: () => ({ ...state, toggle }) }));

import { WantToReadButton } from './WantToReadButton';
import { renderWithProviders } from '../../test/renderWithProviders';
import type { Book } from './groupBooks';
import type { JellyfinItem } from '../../lib/jellyfinTypes';

const book: Book = {
  id: 'b',
  title: 'Dune',
  book: { Id: 'b', Name: 'Dune', Type: 'AudioBook' } as JellyfinItem,
  parts: [],
};

describe('WantToReadButton', () => {
  it('offers to shortlist a book and toggles without bubbling', async () => {
    state = { wanted: false, busy: false };
    const outer = vi.fn();
    renderWithProviders(
      <div onClick={outer}>
        <WantToReadButton book={book} />
      </div>,
    );
    const btn = screen.getByTestId('book-wanted-toggle');
    expect(btn).toHaveAccessibleName('Add to Want to read');
    await userEvent.click(btn);
    expect(toggle).toHaveBeenCalled();
    expect(outer).not.toHaveBeenCalled();
  });

  it('reads as shortlisted and offers to remove', () => {
    state = { wanted: true, busy: false };
    renderWithProviders(<WantToReadButton book={book} />);
    const btn = screen.getByTestId('book-wanted-toggle');
    expect(btn).toHaveAccessibleName('Remove from Want to read');
    expect(btn).toHaveAttribute('aria-pressed', 'true');
  });
});
