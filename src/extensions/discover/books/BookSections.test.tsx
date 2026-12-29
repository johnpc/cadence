import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { DiscoverBook } from './bookDiscoverTypes';
import { HARBOR_WINDS, SALT_ROAD } from './testBooks';

vi.mock('../../../features/shell/useEffectiveOffline', () => ({
  useEffectiveOffline: () => false,
}));
const queries = vi.hoisted(() => ({
  trending: {
    data: undefined as { Books: DiscoverBook[] } | undefined,
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  },
  popular: {
    data: undefined as { Books: DiscoverBook[] } | undefined,
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  },
  newReleases: {
    data: undefined as { Books: DiscoverBook[]; Authors: number } | undefined,
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  },
  search: {
    data: undefined as { Books: DiscoverBook[] } | undefined,
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  },
}));
vi.mock('./bookDiscoverQueries', () => ({
  useTrendingBooks: () => queries.trending,
  usePopularNewBooks: () => queries.popular,
  useBookNewReleases: () => queries.newReleases,
  useBookSearch: () => queries.search,
}));
vi.mock('./BookCard', () => ({
  BookCard: ({ book, context }: { book: DiscoverBook; context: string }) => (
    <p>
      {context}:{book.Title}
    </p>
  ),
}));
import {
  BookNewReleasesSection,
  BookSearchResults,
  PopularNewSection,
  TrendingBooksSection,
} from './BookSections';
import type { BookActions } from './BookCard';

const actions = { addState: 'enabled' } as BookActions;

describe('BookSections', () => {
  it('Trending is named after the source its books came from', () => {
    queries.trending.data = { Books: [SALT_ROAD, HARBOR_WINDS] };
    const { unmount } = render(<TrendingBooksSection actions={actions} />);
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Trending on Hardcover');
    expect(screen.getByText('trending:The Salt Road')).toBeInTheDocument();
    unmount();
    queries.trending.data = { Books: [HARBOR_WINDS] };
    render(<TrendingBooksSection actions={actions} />);
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Trending on Open Library');
  });

  it('Trending empty says the source is not answering', () => {
    queries.trending.data = { Books: [] };
    render(<TrendingBooksSection actions={actions} />);
    expect(screen.getByText('Hardcover isn’t answering right now')).toBeInTheDocument();
  });

  it('New from authors: cards, or the right empty state', () => {
    queries.newReleases.data = { Books: [SALT_ROAD], Authors: 3 };
    const { unmount } = render(<BookNewReleasesSection actions={actions} />);
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent(
      'New from authors on Cadence',
    );
    expect(screen.getByText('new:The Salt Road')).toBeInTheDocument();
    unmount();
    queries.newReleases.data = { Books: [], Authors: 0 };
    const second = render(<BookNewReleasesSection actions={actions} />);
    expect(screen.getByText('No authors on Cadence yet')).toBeInTheDocument();
    expect(
      screen.getByText('Add a few audiobooks and their authors’ new books show up here.'),
    ).toBeInTheDocument();
    second.unmount();
    queries.newReleases.data = { Books: [], Authors: 4 };
    render(<BookNewReleasesSection actions={actions} />);
    expect(screen.getByText('Nothing new just yet')).toBeInTheDocument();
  });

  it('Popular new releases hides itself when the source has none', () => {
    queries.popular.data = { Books: [] };
    const { unmount } = render(<PopularNewSection actions={actions} />);
    expect(screen.queryByTestId('discover-books-popular')).toBeNull();
    unmount();
    queries.popular.data = { Books: [SALT_ROAD] };
    render(<PopularNewSection actions={actions} />);
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Popular new releases');
    expect(screen.getByText('popular:The Salt Road')).toBeInTheDocument();
  });

  it('search results list books or say nothing matched', () => {
    queries.search.data = { Books: [HARBOR_WINDS] };
    const { unmount } = render(<BookSearchResults query="harbor" actions={actions} />);
    expect(screen.getByText('search:Harbor Winds')).toBeInTheDocument();
    unmount();
    queries.search.data = { Books: [] };
    render(<BookSearchResults query="zzz" actions={actions} />);
    expect(screen.getByText('No books match “zzz”')).toBeInTheDocument();
  });
});
