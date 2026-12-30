import { fireEvent, screen } from '@testing-library/react';
import { useLocation } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '../../../test/renderWithProviders';
import type { CommunityItem } from './bookDiscoverTypes';

let items: CommunityItem[] = [];
const loading = false;
vi.mock('./bookDiscoverQueries', () => ({
  useCommunityBooks: () => ({
    data: loading ? undefined : { Items: items },
    isLoading: loading,
    isError: false,
    refetch: vi.fn(),
  }),
}));
let standing = 'none';
const shelve = vi.fn();
vi.mock('./useShelfStanding', () => ({ useShelfStanding: () => ({ standing, shelve }) }));
vi.mock('../../../features/bookshelf/useLibraryBook', () => ({
  useLibraryBook: (id: string | null) =>
    id === 'p1'
      ? {
          id: 'p1',
          title: 'Harbor Winds',
          parts: [],
          book: { Id: 'p1', Name: 'Harbor Winds', Type: 'AudioBook', ImageTags: { Primary: 'x' } },
        }
      : null,
}));
import { CommunityBooksSection } from './CommunityBooksSection';

const item = (over: Partial<CommunityItem>): CommunityItem => ({
  Kind: 'Finished',
  ItemId: 'p1',
  Title: 'Harbor Winds',
  Author: 'Mara Quill',
  Readers: 3,
  UserName: null,
  Rating: null,
  At: '2026-12-29T12:00:00Z',
  Mine: false,
  ...over,
});

function Where() {
  return <p data-testid="where">{useLocation().pathname}</p>;
}

describe('CommunityBooksSection', () => {
  it('hides itself when there is nothing to tell', () => {
    items = [];
    renderWithProviders(<CommunityBooksSection />);
    expect(screen.queryByTestId('discover-books-community')).toBeNull();
  });

  it('tells what readers did, with cover art, and opens the book', () => {
    items = [item({}), item({ Kind: 'Rated', UserName: 'mara', Rating: 5, Readers: 1 })];
    standing = 'shelved';
    renderWithProviders(
      <>
        <CommunityBooksSection />
        <Where />
      </>,
    );
    const shelf = screen.getByTestId('discover-books-community');
    expect(shelf).toHaveTextContent('From the community');
    expect(shelf).toHaveTextContent('What readers on Cadence are up to');
    const metas = screen.getAllByTestId('discover-meta').map((m) => m.textContent);
    expect(metas).toEqual(['3 readers have finished this', 'mara gave this 5 stars']);
    expect(screen.getAllByTestId('discover-kicker')[0]).toHaveTextContent('From the community');
    expect(screen.getAllByTestId('discover-status')[0]).toHaveTextContent('On your bookshelf');
    expect(shelf.querySelector('img')?.getAttribute('src')).toMatch(/Items\/p1\/Images/);
    fireEvent.click(screen.getAllByTestId('discover-action')[0]);
    expect(screen.getByTestId('where')).toHaveTextContent(/\/audiobook\/harbor-winds-p1/);
  });

  it('offers Add to bookshelf for a book not on yours', () => {
    items = [item({ Kind: 'Reading', Readers: 2, Mine: true })];
    standing = 'unshelved';
    renderWithProviders(<CommunityBooksSection />);
    expect(screen.getByTestId('discover-meta')).toHaveTextContent(
      'You and 1 other are reading this',
    );
    const action = screen.getByTestId('discover-action');
    expect(action).toHaveTextContent('Add to bookshelf');
    fireEvent.click(action);
    expect(shelve).toHaveBeenCalled();
  });
});
