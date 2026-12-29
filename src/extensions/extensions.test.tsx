import { MemoryRouter } from 'react-router-dom';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
vi.mock('../lib/runtimeConfig', () => ({
  lidarrProxyEnabled: vi.fn(() => true),
  deezerImportEnabled: vi.fn(() => false),
  bookDiscoverEnabled: vi.fn(() => false),
  bookGrabEnabled: vi.fn(() => true),
}));
vi.mock('../lib/musicGrabberStore', () => ({ musicGrabberConfigured: vi.fn(() => false) }));
vi.mock('./discover/DiscoverPrompt', () => ({
  DiscoverPrompt: ({ query, target = 'music' }: { query: string; target?: string }) => (
    <p>
      request {target} {query}
    </p>
  ),
}));
vi.mock('./grab/GrabPrompt', () => ({
  GrabPrompt: ({ query }: { query: string }) => <p>grab {query}</p>,
}));
vi.mock('./deezer/DeezerMissingArtists', () => ({
  DeezerMissingArtists: ({ playlistId }: { playlistId: string }) => <p>missing {playlistId}</p>,
}));
vi.mock('./grab/GrabBackend', () => ({ GrabBackend: () => <p>grab settings</p> }));
const session = vi.hoisted(() => ({
  value: { token: 't', userId: 'u', isAdmin: true } as {
    token: string;
    userId: string;
    isAdmin?: boolean;
  } | null,
}));
vi.mock('../lib/sessionStore', () => ({ getSession: () => session.value }));
import { isExtensionEnabled } from './flags';
import { bookDiscoverEnabled } from '../lib/runtimeConfig';
import { musicGrabberConfigured } from '../lib/musicGrabberStore';
import {
  BooksSearchEmptyExtras,
  DiscoverBooksButton,
  DiscoverBooksLink,
} from './slots/BooksExtras';
import { SearchEmptyExtras } from './slots/SearchEmptyExtras';
import { PlaylistExtras } from './slots/PlaylistExtras';
import { SettingsExtras } from './slots/SettingsExtras';

describe('extensions', () => {
  it('each flag is its deployment predicate', () => {
    expect(isExtensionEnabled('requests')).toBe(true);
    expect(isExtensionEnabled('deezerImport')).toBe(false);
    expect(isExtensionEnabled('grab')).toBe(false);
    // Discover is on when either acquisition extension is.
    expect(isExtensionEnabled('discover')).toBe(true);
    // Books: discovery needs the plugin's flag; adding needs discovery AND BookGrab.
    expect(isExtensionEnabled('bookDiscover')).toBe(false);
    expect(isExtensionEnabled('bookGrab')).toBe(false);
    vi.mocked(bookDiscoverEnabled).mockReturnValue(true);
    expect(isExtensionEnabled('bookDiscover')).toBe(true);
    expect(isExtensionEnabled('bookGrab')).toBe(true);
    vi.mocked(bookDiscoverEnabled).mockReturnValue(false);
  });

  it('the Discover books link falls back to plain copy where books are not discoverable', () => {
    const off = render(
      <MemoryRouter>
        <DiscoverBooksLink fallback={<p>no discover</p>}>
          <p>go discover</p>
        </DiscoverBooksLink>
      </MemoryRouter>,
    );
    expect(screen.getByText('no discover')).toBeInTheDocument();
    expect(screen.queryByTestId('bookshelf-discover-link')).toBeNull();
    off.unmount();
    vi.mocked(bookDiscoverEnabled).mockReturnValue(true);
    render(
      <MemoryRouter>
        <DiscoverBooksLink fallback={<p>no discover</p>}>
          <p>go discover</p>
        </DiscoverBooksLink>
      </MemoryRouter>,
    );
    expect(screen.getByTestId('bookshelf-discover-link')).toHaveAttribute(
      'href',
      '/discover/books',
    );
    expect(screen.getByText('Go to Discover')).toBeInTheDocument();
    vi.mocked(bookDiscoverEnabled).mockReturnValue(false);
  });

  it('the Books tab slots render only where the server offers book discovery', async () => {
    const off = render(
      <>
        <DiscoverBooksButton />
        <BooksSearchEmptyExtras query="dune" show />
      </>,
    );
    expect(screen.queryByTestId('audiobooks-discover')).toBeNull();
    expect(screen.queryByText(/request books/)).toBeNull();
    off.unmount();
    vi.mocked(bookDiscoverEnabled).mockReturnValue(true);
    render(
      <>
        <DiscoverBooksButton />
        <BooksSearchEmptyExtras query="dune" show={false} />
      </>,
    );
    expect(screen.getByTestId('audiobooks-discover')).toBeInTheDocument();
    expect(screen.queryByText(/request books/)).toBeNull(); // not until a search comes up empty
    const { rerender } = render(<BooksSearchEmptyExtras query="dune" show />);
    expect(await screen.findByText('request books dune')).toBeInTheDocument();
    rerender(<BooksSearchEmptyExtras query="dune" show={false} />); // latched: stays mounted
    expect(screen.getByText('request books dune')).toBeInTheDocument();
    vi.mocked(bookDiscoverEnabled).mockReturnValue(false);
  });

  it('slots render their extensions', async () => {
    render(
      <>
        <SearchEmptyExtras query="rare b-side" show />
        <PlaylistExtras playlistId="pl1" />
        <SettingsExtras />
      </>,
    );
    // The search prompts load on first use (lazy), so they arrive a tick later —
    // and only for extensions this deployment offers (Grab is off here).
    expect(await screen.findByText('request music rare b-side')).toBeInTheDocument();
    expect(screen.queryByText('grab rare b-side')).toBeNull();
    expect(screen.getByText('missing pl1')).toBeInTheDocument();
    expect(screen.getByText('grab settings')).toBeInTheDocument();
  });

  it('loads the Grab prompt only once a grabber is configured', async () => {
    vi.mocked(musicGrabberConfigured).mockReturnValue(true);
    render(<SearchEmptyExtras query="rare b-side" show />);
    expect(await screen.findByText('grab rare b-side')).toBeInTheDocument();
    vi.mocked(musicGrabberConfigured).mockReturnValue(false);
  });

  it('loads nothing under a search that has not come up empty', () => {
    render(<SearchEmptyExtras query="rare b-side" show={false} />);
    expect(screen.queryByText('request music rare b-side')).toBeNull();
    expect(screen.queryByText('grab rare b-side')).toBeNull();
  });

  it('offers the Grab server settings to admins only (unless one is already set)', () => {
    session.value = { token: 't', userId: 'u', isAdmin: false };
    const { unmount } = render(<SettingsExtras />);
    expect(screen.queryByText('grab settings')).toBeNull();
    unmount();
    vi.mocked(musicGrabberConfigured).mockReturnValue(true);
    render(<SettingsExtras />);
    expect(screen.getByText('grab settings')).toBeInTheDocument();
  });
});
