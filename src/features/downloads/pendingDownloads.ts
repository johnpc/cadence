import { createStoredValue } from '../../lib/store';
import type { JellyfinItem } from '../../lib/jellyfinTypes';

/**
 * The tracks whose bytes are being fetched by the NATIVE background downloader,
 * keyed by id. The native side only knows the id and the URL; the index needs
 * the track's metadata when the file lands — which may be on a later launch, so
 * this lives on disk (localStorage; a handful of small records).
 */
type Pending = Record<string, JellyfinItem>;

const store = createStoredValue<Pending>({
  key: 'cadence.downloads.pending',
  parse: (raw) => {
    try {
      const parsed: unknown = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
        ? (parsed as Pending)
        : {};
    } catch {
      return {};
    }
  },
  serialize: JSON.stringify,
});

export const rememberPending = (item: JellyfinItem): void =>
  store.update((m) => ({ ...m, [item.Id]: item }));

export function forgetPending(id: string): void {
  store.update((m) => {
    if (!(id in m)) return m;
    const next = { ...m };
    delete next[id];
    return next;
  });
}

export const pendingItem = (id: string): JellyfinItem | undefined => store.get()[id];
export const readPending = (): JellyfinItem[] => Object.values(store.get());
