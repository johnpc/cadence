import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

const toggle = vi.fn();
let state = { finished: false, busy: false };
vi.mock('./useFinishedToggle', () => ({ useFinishedToggle: () => ({ ...state, toggle }) }));

import { MarkFinishedButton } from './MarkFinishedButton';
import { renderWithProviders } from '../../test/renderWithProviders';
import type { Book } from './groupBooks';
import type { JellyfinItem } from '../../lib/jellyfinTypes';

const book: Book = {
  id: 'b',
  title: 'Dune',
  book: { Id: 'b', Name: 'Dune', Type: 'AudioBook' } as JellyfinItem,
  parts: [],
};

describe('MarkFinishedButton', () => {
  it('offers to mark an unfinished book finished and toggles without bubbling', async () => {
    state = { finished: false, busy: false };
    const outer = vi.fn();
    renderWithProviders(
      <div onClick={outer}>
        <MarkFinishedButton book={book} />
      </div>,
    );
    const btn = screen.getByTestId('book-finished-toggle');
    expect(btn).toHaveAccessibleName('Mark as finished');
    expect(btn).toHaveAttribute('aria-pressed', 'false');
    await userEvent.click(btn);
    expect(toggle).toHaveBeenCalled();
    expect(outer).not.toHaveBeenCalled();
  });

  it('reads as finished (lit) and offers to undo', () => {
    state = { finished: true, busy: false };
    renderWithProviders(<MarkFinishedButton book={book} />);
    const btn = screen.getByTestId('book-finished-toggle');
    expect(btn).toHaveAccessibleName('Mark as unfinished');
    expect(btn).toHaveClass('finished-btn--on');
  });

  it('is disabled while the request is in flight', () => {
    state = { finished: false, busy: true };
    renderWithProviders(<MarkFinishedButton book={book} />);
    expect(screen.getByTestId('book-finished-toggle')).toBeDisabled();
  });
});
