import { Redirect, Route } from 'react-router-dom';
import type { ReactElement } from 'react';
import { Home } from './features/home/Home';
import { Search } from './features/search/Search';
import { Library } from './features/library/Library';
import { OfflineRedirect } from './features/offline/OfflineRedirect';
import * as L from './lazyPages';
import type { ShellMode } from './features/shell/useOfflineShell';

interface AppRoute {
  key: string;
  path?: string;
  element: ReactElement;
  /** What the route renders in the `offline` shell (default: the same). */
  offline?: ReactElement;
}

/** The signed-in routes. In the offline shell the tab roots become their on-device
 * counterparts and a collection's page is served from the downloads
 * (OfflineRedirect) — so every link still lands somewhere that works with no
 * server. The `/artist/:id/tracks` route precedes `/artist/:id` so the more
 * specific path matches first. */
const ROUTES: AppRoute[] = [
  { key: 'home', path: '/home', element: <Home />, offline: <L.OfflineHome /> },
  { key: 'search', path: '/search', element: <Search /> },
  { key: 'library', path: '/library', element: <Library />, offline: <L.OfflineLibraryPage /> },
  { key: 'liked', path: '/liked', element: <L.LikedSongsPage /> },
  { key: 'downloads', path: '/downloads', element: <L.DownloadsPage /> },
  {
    key: 'audiobooks',
    path: '/audiobooks',
    element: <L.AudiobooksPage />,
    offline: <L.OfflineBooksPage />,
  },
  { key: 'audiobooks-cadence', path: '/audiobooks/cadence', element: <L.CadenceBooksPage /> },
  {
    key: 'audiobook',
    path: '/audiobook/:id',
    element: <L.BookDetail />,
    offline: <OfflineRedirect kind="audiobook" />,
  },
  { key: 'offline', path: '/offline', element: <L.OfflineLibraryPage /> },
  { key: 'offline-group', path: '/offline/:kind/:id', element: <L.OfflineGroupPage /> },
  { key: 'settings', path: '/settings', element: <L.Settings /> },
  {
    key: 'playlist',
    path: '/playlist/:id',
    element: <L.PlaylistDetail />,
    offline: <OfflineRedirect kind="playlist" />,
  },
  {
    key: 'album',
    path: '/album/:id',
    element: <L.AlbumDetail />,
    offline: <OfflineRedirect kind="album" />,
  },
  {
    key: 'artist-tracks',
    path: '/artist/:id/tracks',
    element: <L.ArtistTracksPage />,
    offline: <OfflineRedirect kind="artist" />,
  },
  {
    key: 'artist',
    path: '/artist/:id',
    element: <L.ArtistDetail />,
    offline: <OfflineRedirect kind="artist" />,
  },
  { key: 'song', path: '/song/:id', element: <L.SongDetail /> },
  { key: 'genre', path: '/genre/:name', element: <L.GenreDetail /> },
  { key: 'history', path: '/history', element: <L.History /> },
  { key: 'discover', path: '/discover', element: <L.Discover /> },
  // The old Requests address (bookmarks, an old deep link) is an alias of Discover: a real
  // route, not a Redirect — a redirect left Ionic's outlet holding a second Discover page.
  { key: 'requests-legacy', path: '/requests', element: <L.Discover /> },
  {
    key: 'discover-playlist',
    path: '/discover/playlist/:deezerId',
    element: <L.DiscoverPlaylistPage />,
  },
  { key: 'discover-books', path: '/discover/books', element: <L.DiscoverBooksPage /> },
  { key: 'discover-book', path: '/discover/books/:key', element: <L.DiscoverBookPage /> },
  { key: 'deezer-import', path: '/import/deezer', element: <L.DeezerImport /> },
  { key: 'root', path: '/', element: <Redirect to="/home" /> },
  { key: 'notfound', element: <L.NotFound /> },
];

/** The signed-in route table. Returned as an array (not a wrapper component) so
 * these stay DIRECT children of IonRouterOutlet — Ionic inspects the outlet's
 * direct children to drive page transitions, so they can't be nested. */
export function appRouteList(mode: ShellMode) {
  return ROUTES.map((r) => (
    <Route exact={r.path !== undefined} path={r.path} key={r.key}>
      {mode === 'offline' && r.offline ? r.offline : r.element}
    </Route>
  ));
}
