import { act, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '../../../test/renderWithProviders';
import type { BookGrabStatus } from './bookDiscoverTypes';

const flags = vi.hoisted(() => ({ on: new Set(['discover', 'bookDiscover', 'bookGrab']) }));
vi.mock('../../flags', () => ({ isExtensionEnabled: (id: string) => flags.on.has(id) }));
vi.mock('../../../features/shell/useEffectiveOffline', () => ({
  useEffectiveOffline: () => false,
}));
vi.mock('../../../features/toast/useToast', () => ({ useToast: () => vi.fn() }));
const status = vi.hoisted(() => ({ data: undefined as BookGrabStatus | undefined }));
vi.mock('./bookDiscoverQueries', () => ({ useBookGrabStatus: () => status }));
vi.mock('./BookSections', () => ({
  BookNewReleasesSection: ({ actions }: { actions: { addState: string } }) => (
    <p>new releases ({actions.addState})</p>
  ),
  PopularNewSection: () => <p>popular</p>,
  TrendingBooksSection: () => <p>trending</p>,
  BookSearchResults: ({ query }: { query: string }) => <p>results for {query}</p>,
}));
vi.mock('./CommunityBooksSection', () => ({ CommunityBooksSection: () => <p>community</p> }));
vi.mock('./EditionsSheet', () => ({
  EditionsSheet: ({ book }: { book: { Title: string } | null }) => (
    <p>sheet {book ? book.Title : 'closed'}</p>
  ),
}));
import { DiscoverBooksPage } from './DiscoverBooksPage';

function type(value: string) {
  act(() => {
    screen
      .getByTestId('discover-books-search')
      .dispatchEvent(new CustomEvent('ionInput', { detail: { value } }));
  });
}

afterEach(() => {
  status.data = undefined;
  flags.on = new Set(['discover', 'bookDiscover', 'bookGrab']);
});

describe('DiscoverBooksPage', () => {
  it('shows the title, search, helper and the shelves in order; Add is offered', () => {
    renderWithProviders(<DiscoverBooksPage />);
    expect(screen.getByRole('heading', { level: 1, name: 'Discover books' })).toBeInTheDocument();
    expect(screen.getByTestId('discover-books-search')).toHaveAttribute(
      'placeholder',
      'Search any book to add to Cadence',
    );
    expect(screen.getByTestId('discover-books-hint')).toHaveTextContent(
      'Audiobooks not on Cadence yet can be added here. Your Library is what you’ve saved.',
    );
    expect(screen.getByTestId('discover-books').textContent).toBe(
      'communitynew releases (enabled)populartrending',
    );
    expect(screen.queryByTestId('bookgrab-banner')).toBeNull();
    expect(screen.getByText('sheet closed')).toBeInTheDocument();
  });

  it('when BookGrab is unwell the banner shows and Add is disabled everywhere', () => {
    status.data = {
      State: 'SessionProblem',
      Message: 'BookGrab has no MyAnonamouse session',
      Hint: null,
    };
    renderWithProviders(<DiscoverBooksPage />);
    expect(screen.getByTestId('bookgrab-banner')).toHaveTextContent(
      'Book downloads aren’t working right now — BookGrab has no MyAnonamouse session.',
    );
    expect(screen.getByText('new releases (disabled)')).toBeInTheDocument();
  });

  it('without the bookGrab flag Add is hidden', () => {
    flags.on = new Set(['discover', 'bookDiscover']);
    renderWithProviders(<DiscoverBooksPage />);
    expect(screen.getByText('new releases (hidden)')).toBeInTheDocument();
  });

  it('typing swaps the shelves for results once the query settles', async () => {
    renderWithProviders(<DiscoverBooksPage />);
    type('dune');
    expect(screen.queryByText(/results for/)).toBeNull();
    await waitFor(() => expect(screen.getByText('results for dune')).toBeInTheDocument());
    expect(screen.queryByText('trending')).toBeNull();
  });

  it('a ?q= deep link pre-fills the search', async () => {
    renderWithProviders(<DiscoverBooksPage />, { route: '/discover/books?q=salt%20road' });
    expect(screen.getByTestId('discover-books-search')).toHaveAttribute('value', 'salt road');
    await waitFor(() => expect(screen.getByText('results for salt road')).toBeInTheDocument());
  });
});
