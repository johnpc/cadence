import { fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '../../../test/renderWithProviders';
import { resetDiscoverOverrides } from '../discoverOverrides';
import type { BookGrabStatus, DiscoverBookDetail } from './bookDiscoverTypes';
import { markBookAdding } from './bookOverrides';
import { HARBOR_WINDS, SALT_ROAD } from './testBooks';

const flags = vi.hoisted(() => ({ on: new Set(['discover', 'bookDiscover', 'bookGrab']) }));
vi.mock('../../flags', () => ({ isExtensionEnabled: (id: string) => flags.on.has(id) }));
vi.mock('../../../features/shell/useEffectiveOffline', () => ({
  useEffectiveOffline: () => false,
}));
vi.mock('../../../features/toast/useToast', () => ({ useToast: () => vi.fn() }));
const q = vi.hoisted(() => ({
  book: {
    data: undefined as DiscoverBookDetail | undefined,
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  },
  status: { data: undefined as BookGrabStatus | undefined },
  params: { key: 'hc%3A101' }, // as react-router v5 hands it over: still encoded
  state: undefined as { book?: typeof SALT_ROAD } | undefined,
}));
const askedKeys = vi.hoisted(() => [] as string[]);
vi.mock('./bookDiscoverQueries', () => ({
  useDiscoverBook: (key: string) => {
    askedKeys.push(key);
    return q.book;
  },
  useBookGrabStatus: () => q.status,
}));
vi.mock('./EditionsSheet', () => ({
  EditionsSheet: ({ book }: { book: { Title: string } | null }) => (
    <p>sheet {book ? book.Title : 'closed'}</p>
  ),
}));
const push = vi.hoisted(() => vi.fn());
vi.mock('react-router-dom', async () => ({
  ...(await vi.importActual<typeof import('react-router-dom')>('react-router-dom')),
  useHistory: () => ({ push }),
  useParams: () => q.params,
  useLocation: () => ({ pathname: '/discover/books/hc:101', search: '', state: q.state }),
}));
vi.mock('./BookDescription', () => ({
  BookDescription: ({ text }: { text: string | null }) => <p>about: {text ?? 'none'}</p>,
}));
import { DiscoverBookPage } from './DiscoverBookPage';

afterEach(() => {
  vi.clearAllMocks();
  resetDiscoverOverrides();
  q.book = { data: undefined, isLoading: false, isError: false, refetch: vi.fn() };
  q.status = { data: undefined };
  q.state = undefined;
  flags.on = new Set(['discover', 'bookDiscover', 'bookGrab']);
});

describe('DiscoverBookPage', () => {
  it('renders the hydrated book: kicker, title, author, meta, 3 genres, status, Add, about, link', () => {
    q.book.data = { ...SALT_ROAD, Description: 'A road of salt.' };
    renderWithProviders(<DiscoverBookPage />);
    expect(askedKeys.at(-1)).toBe('hc:101'); // decoded before it reaches the plugin
    expect(screen.getByTestId('discover-book-kicker')).toHaveTextContent('Book · 2024');
    expect(screen.getByTestId('discover-book-title')).toHaveTextContent('The Salt Road');
    expect(screen.getByTestId('discover-book-author')).toHaveTextContent('by Mira Castellan');
    expect(screen.getByTestId('discover-book-meta')).toHaveTextContent(
      '10h 30m · ★ 4.4 · 16k readers',
    );
    expect(screen.getByTestId('discover-book-genres').children).toHaveLength(3);
    expect(screen.getByTestId('discover-book-status')).toHaveTextContent('Not on Cadence yet');
    expect(screen.getByText('about: A road of salt.')).toBeInTheDocument();
    expect(screen.getByTestId('discover-book-link')).toHaveAttribute(
      'href',
      'https://hardcover.app/books/the-salt-road',
    );
    const action = screen.getByTestId('discover-book-action');
    expect(action).toHaveTextContent('Add to Cadence');
    fireEvent.click(action);
    expect(screen.getByText('sheet The Salt Road')).toBeInTheDocument();
  });

  it('a book on Cadence opens its library page; no meta, genres or link when unknown', () => {
    q.params = { key: 'ol:OL2W' };
    q.book.data = { ...HARBOR_WINDS, Description: null };
    renderWithProviders(<DiscoverBookPage />);
    expect(screen.queryByTestId('discover-book-meta')).toBeNull();
    expect(screen.queryByTestId('discover-book-genres')).toBeNull();
    expect(screen.queryByTestId('discover-book-link')).toBeNull();
    expect(screen.getByText('about: none')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('discover-book-action'));
    expect(push).toHaveBeenCalledWith('/audiobook/harbor-winds-abcdef12');
    q.params = { key: 'hc:101' };
  });

  it('paints first from the card that opened it, while the fetch is still out', () => {
    q.state = { book: SALT_ROAD };
    q.book = { data: undefined, isLoading: true, isError: false, refetch: vi.fn() };
    renderWithProviders(<DiscoverBookPage />);
    expect(screen.getByTestId('discover-book-title')).toHaveTextContent('The Salt Road');
    expect(screen.queryByTestId('load-loading')).toBeNull();
  });

  it('a cold miss shows loading, then an error with Try again, then not found', () => {
    q.book = { data: undefined, isLoading: true, isError: false, refetch: vi.fn() };
    const { unmount } = renderWithProviders(<DiscoverBookPage />);
    expect(screen.getByTestId('load-loading')).toBeInTheDocument();
    unmount();
    q.book = { data: undefined, isLoading: false, isError: true, refetch: vi.fn() };
    const errored = renderWithProviders(<DiscoverBookPage />);
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(q.book.refetch).toHaveBeenCalledOnce();
    errored.unmount();
    q.book = { data: undefined, isLoading: false, isError: false, refetch: vi.fn() };
    renderWithProviders(<DiscoverBookPage />);
    expect(screen.getByText('Book not found')).toBeInTheDocument();
  });

  it('BookGrab unwell → the Add button is held; added this session → the badge', () => {
    q.book.data = { ...SALT_ROAD, Description: null };
    q.status.data = { State: 'Unreachable', Message: 'down', Hint: null };
    const { unmount } = renderWithProviders(<DiscoverBookPage />);
    const action = screen.getByTestId('discover-book-action');
    expect(action).toHaveTextContent('Can’t add right now');
    expect(action).toBeDisabled();
    unmount();
    markBookAdding(SALT_ROAD.Title, SALT_ROAD.Author);
    renderWithProviders(<DiscoverBookPage />);
    expect(screen.getByTestId('discover-book-status')).toHaveTextContent('Being added to Cadence');
    expect(screen.getByTestId('discover-book-badge')).toHaveTextContent('On its way');
    expect(screen.queryByTestId('discover-book-action')).toBeNull();
  });
});
