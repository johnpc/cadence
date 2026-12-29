import { act, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useLocation } from 'react-router-dom';
import { renderWithProviders } from '../../test/renderWithProviders';
import { Discover } from './Discover';

const flags = vi.hoisted(() => ({ on: new Set(['discover', 'requests', 'deezerImport']) }));
vi.mock('../flags', () => ({ isExtensionEnabled: (id: string) => flags.on.has(id) }));
vi.mock('./books/BooksEntryCard', () => ({ BooksEntryCard: () => <p>books entry</p> }));
vi.mock('../../features/shell/useEffectiveOffline', () => ({ useEffectiveOffline: () => false }));
vi.mock('../../features/toast/useToast', () => ({ useToast: () => vi.fn() }));
vi.mock('../requests/DownloadQueue', () => ({ DownloadQueue: () => <p>queue</p> }));
vi.mock('./DiscoverSections', () => ({
  TrendingSection: () => <p>trending</p>,
  NewReleasesSection: () => <p>new releases</p>,
  PlaylistsSection: () => <p>playlists</p>,
}));
vi.mock('./DiscoverSearchResults', () => ({
  DiscoverSearchResults: ({ query }: { query: string }) => <p>results for {query}</p>,
}));

function type(value: string) {
  act(() => {
    screen
      .getByTestId('discover-search')
      .dispatchEvent(new CustomEvent('ionInput', { detail: { value } }));
  });
}

function Where() {
  return <p data-testid="where">{useLocation().pathname}</p>;
}

afterEach(() => {
  vi.useRealTimers();
  flags.on = new Set(['discover', 'requests', 'deezerImport']);
});

describe('Discover', () => {
  it('shows the search field, the helper line and the sections top to bottom', () => {
    renderWithProviders(<Discover />);
    expect(screen.getByTestId('discover-search')).toHaveAttribute(
      'placeholder',
      'Search anything to add to Cadence',
    );
    expect(screen.getByTestId('discover-hint')).toHaveTextContent(
      'Artists and playlists not on Cadence yet can be added here. Your Library is what you’ve saved.',
    );
    const body = screen.getByTestId('discover');
    expect(body.textContent).toBe('queuenew releasesplayliststrending');
    expect(screen.getByRole('heading', { level: 1, name: 'Discover' })).toBeInTheDocument();
  });

  it('typing swaps the sections for results once the query settles', async () => {
    renderWithProviders(<Discover />);
    type('boy');
    expect(screen.queryByText(/results for/)).toBeNull(); // still debouncing
    await waitFor(() => expect(screen.getByText('results for boy')).toBeInTheDocument());
    expect(screen.queryByText('trending')).toBeNull();
    type(' ');
    await waitFor(() => expect(screen.getByText('trending')).toBeInTheDocument());
  });

  it('a ?q= deep link pre-fills the search', async () => {
    renderWithProviders(<Discover />, { route: '/discover?q=ada%20vance' });
    expect(screen.getByTestId('discover-search')).toHaveAttribute('value', 'ada vance');
    await waitFor(() => expect(screen.getByText('results for ada vance')).toBeInTheDocument());
  });

  it('leads with the Books entry card when the server offers book discovery', () => {
    flags.on.add('bookDiscover');
    renderWithProviders(<Discover />);
    expect(screen.getByTestId('discover').textContent).toBe(
      'books entryqueuenew releasesplayliststrending',
    );
  });

  it('a books-only server lands straight on Discover books', () => {
    flags.on = new Set(['bookDiscover']);
    renderWithProviders(
      <>
        <Discover />
        <Where />
      </>,
      { route: '/discover' },
    );
    expect(screen.getByTestId('where')).toHaveTextContent('/discover/books');
    expect(screen.queryByTestId('discover-search')).toBeNull();
  });
});
