import { usePluginConfigHydrated } from '../../lib/pluginConfigHydration';
import { bookShelfEnabled } from '../../lib/runtimeConfig';

/** What the books destination is called: "Your Bookshelf" when the server keeps
 * one per user (the tab shows only your books), plain "Books" otherwise. Pure. */
export function booksTabLabel(shelf: boolean): string {
  return shelf ? 'Your Bookshelf' : 'Books';
}

/** The books tab's name, re-read once the plugin config has settled — the tab
 * bar and sidebar mount before /Cadence/Config has answered. */
export function useBooksTabLabel(): string {
  usePluginConfigHydrated();
  return booksTabLabel(bookShelfEnabled());
}
