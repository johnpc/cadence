import { lazy, Suspense, type ComponentType } from 'react';
import { useLocation } from 'react-router-dom';
import { ErrorBoundary } from './components/ErrorBoundary';

/** Wrap a named page export in React.lazy (our pages are named, not default,
 * exports) plus a Suspense boundary AND a content-level ErrorBoundary, so route
 * usage stays a plain `<LazyPage />`. Detail/secondary pages are code-split —
 * the initial load ships only the three tab roots + player; each resolves its
 * chunk on first navigation (Ionic's page transition covers the brief gap).
 *
 * The ErrorBoundary is keyed by pathname: if a detail page throws, only the
 * content area shows a recoverable "Try again" panel — the tab bar and
 * mini-player keep working — and navigating elsewhere clears it automatically. */
function lazyPage(load: () => Promise<Record<string, ComponentType>>, name: string): ComponentType {
  const Loaded = lazy(() => load().then((m) => ({ default: m[name] })));
  return function LazyPage() {
    const { pathname } = useLocation();
    return (
      <ErrorBoundary variant="content" resetKey={pathname}>
        <Suspense fallback={null}>
          <Loaded />
        </Suspense>
      </ErrorBoundary>
    );
  };
}

export const LikedSongsPage = lazyPage(
  () => import('./features/library/LikedSongsPage'),
  'LikedSongsPage',
);
export const Settings = lazyPage(() => import('./features/settings/Settings'), 'Settings');
export const DownloadsPage = lazyPage(
  () => import('./features/downloads/DownloadsPage'),
  'DownloadsPage',
);
export const CadenceBooksPage = lazyPage(
  () => import('./features/bookshelf/CadenceBooksPage'),
  'CadenceBooksPage',
);
export const AudiobooksPage = lazyPage(
  () => import('./features/audiobook/AudiobooksPage'),
  'AudiobooksPage',
);
export const OfflineLibraryPage = lazyPage(
  () => import('./features/offline/OfflineLibraryPage'),
  'OfflineLibraryPage',
);
export const OfflineHome = lazyPage(() => import('./features/offline/OfflineHome'), 'OfflineHome');
export const OfflineBooksPage = lazyPage(
  () => import('./features/offline/OfflineBooksPage'),
  'OfflineBooksPage',
);
export const OfflineGroupPage = lazyPage(
  () => import('./features/offline/OfflineGroupPage'),
  'OfflineGroupPage',
);
export const PlaylistDetail = lazyPage(
  () => import('./features/playlists/PlaylistDetail'),
  'PlaylistDetail',
);
export const AlbumDetail = lazyPage(() => import('./features/album/AlbumDetail'), 'AlbumDetail');
export const BookDetail = lazyPage(() => import('./features/audiobook/BookDetail'), 'BookDetail');
export const ArtistDetail = lazyPage(
  () => import('./features/artist/ArtistDetail'),
  'ArtistDetail',
);
export const SongDetail = lazyPage(() => import('./features/song/SongDetail'), 'SongDetail');
export const ArtistTracksPage = lazyPage(
  () => import('./features/artist/ArtistTracksPage'),
  'ArtistTracksPage',
);
export const GenreDetail = lazyPage(() => import('./features/genre/GenreDetail'), 'GenreDetail');
export const History = lazyPage(() => import('./features/home/History'), 'History');
export const Discover = lazyPage(() => import('./extensions/discover/Discover'), 'Discover');
export const DiscoverPlaylistPage = lazyPage(
  () => import('./extensions/discover/DiscoverPlaylistPage'),
  'DiscoverPlaylistPage',
);
export const DiscoverBooksPage = lazyPage(
  () => import('./extensions/discover/books/DiscoverBooksPage'),
  'DiscoverBooksPage',
);
export const DiscoverBookPage = lazyPage(
  () => import('./extensions/discover/books/DiscoverBookPage'),
  'DiscoverBookPage',
);
export const DeezerImport = lazyPage(
  () => import('./extensions/deezer/DeezerImport'),
  'DeezerImport',
);
export const NotFound = lazyPage(() => import('./features/shell/NotFound'), 'NotFound');
