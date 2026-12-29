import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '../../test/renderWithProviders';
import type { PendingBook } from './bookShelfApi';

let pending: PendingBook[] = [];
const remove = vi.fn();
vi.mock('./useBookShelf', () => ({
  useBookShelf: () => ({ shelf: {}, pending, ready: true }),
  useRemovePending: () => ({ remove, busy: false }),
}));
import { PendingRequests } from './PendingRequests';

describe('PendingRequests', () => {
  it('renders nothing when nothing is on the way', () => {
    pending = [];
    renderWithProviders(<PendingRequests />);
    expect(screen.queryByTestId('shelf-pending')).toBeNull();
  });

  it('lists each request with author and date, and can withdraw one', async () => {
    pending = [
      { Title: 'Salt Road', Author: 'Mira', RequestedAt: new Date().toISOString() },
      { Title: 'Solo', Author: null, RequestedAt: new Date().toISOString() },
    ];
    renderWithProviders(<PendingRequests />);
    expect(screen.getByText('Coming to your bookshelf')).toBeInTheDocument();
    const rows = screen.getAllByTestId('shelf-pending-row');
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent('Salt Road');
    expect(rows[0]).toHaveTextContent(/Mira · Requested \w+ \d+ · being added to Cadence/);
    expect(rows[1]).not.toHaveTextContent('·  Requested');
    await userEvent.click(
      screen.getByLabelText('Not coming after all: remove Salt Road from your requests'),
    );
    expect(remove).toHaveBeenCalledWith(pending[0]);
  });
});
