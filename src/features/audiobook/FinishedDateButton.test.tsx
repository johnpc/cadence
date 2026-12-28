import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

vi.mock('./FinishedDateAlert', () => ({
  FinishedDateAlert: () => <div data-testid="date-alert" />,
}));

import { FinishedDateButton } from './FinishedDateButton';
import { renderWithProviders } from '../../test/renderWithProviders';
import type { Book } from './groupBooks';
import type { JellyfinItem } from '../../lib/jellyfinTypes';

const part = (played: boolean, date?: string): JellyfinItem =>
  ({
    Id: 'a',
    Name: 'Dune',
    Type: 'AudioBook',
    UserData: { Played: played, LastPlayedDate: date },
  }) as JellyfinItem;
const mk = (p: JellyfinItem): Book => ({ id: 'a', title: 'Dune', book: p, parts: [p] });

describe('FinishedDateButton', () => {
  it('offers to change the date and opens the date prompt', async () => {
    renderWithProviders(<FinishedDateButton book={mk(part(true, '2026-11-20T12:00:00Z'))} />);
    const btn = screen.getByTestId('book-finished-date');
    expect(btn).toHaveTextContent('Change date');
    expect(screen.queryByTestId('date-alert')).not.toBeInTheDocument();
    await userEvent.click(btn);
    expect(screen.getByTestId('date-alert')).toBeInTheDocument();
  });

  it('is absent for an unfinished book', () => {
    renderWithProviders(<FinishedDateButton book={mk(part(false))} />);
    expect(screen.queryByTestId('book-finished-date')).not.toBeInTheDocument();
  });
});
