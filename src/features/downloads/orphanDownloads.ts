import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { getItemsByIds } from '../../lib/jellyfinItems';
import { getSession } from '../../lib/sessionStore';
import { addToIndex, indexedIds } from './downloadIndex';

/**
 * Downloads on disk that the index has forgotten — adopt them back.
 *
 * The audio files live at `downloads/<id>.audio` (filesystemBlobStore) and the
 * index lives in IndexedDB; the two can drift apart (an index lost to the old
 * size-capped localStorage copy, a crash between the file landing and the index
 * write). John's phone had 156 such files: complete, playable, invisible. Each
 * id is a Jellyfin item id, so while online the metadata is one request away.
 * Files the server no longer knows stay untouched (nothing is ever deleted here).
 */
const AUDIO = /^([0-9a-f]{32})\.audio$/i;

export interface OrphanDeps {
  listFiles(): Promise<string[]>;
  lookup(ids: string[]): Promise<{ Id: string }[]>;
  indexed(): Set<string>;
  adopt(item: { Id: string }): void;
}

export const orphanIdsOnDisk = (files: string[], indexed: Set<string>): string[] =>
  files.map((f) => AUDIO.exec(f)?.[1]).filter((id): id is string => !!id && !indexed.has(id));

/** Adopt every orphan the server knows. Returns how many were adopted. */
export async function adoptOrphanDownloads(deps: OrphanDeps): Promise<number> {
  const orphans = orphanIdsOnDisk(await deps.listFiles(), deps.indexed());
  if (!orphans.length) return 0;
  const items = await deps.lookup(orphans);
  for (const item of items) deps.adopt(item);
  return items.length;
}

const realDeps: OrphanDeps = {
  listFiles: async () => {
    try {
      const { files } = await Filesystem.readdir({ path: 'downloads', directory: Directory.Data });
      return files.map((f) => f.name);
    } catch {
      return [];
    }
  },
  lookup: (ids) => getItemsByIds(ids),
  indexed: indexedIds,
  adopt: (item) => addToIndex(item as Parameters<typeof addToIndex>[0]),
};

/** iOS app, signed in: run the adoption once per launch (best-effort). */
export async function adoptOrphanDownloadsOnDevice(): Promise<number> {
  if (!Capacitor.isNativePlatform() || !getSession()?.token) return 0;
  return adoptOrphanDownloads(realDeps).catch(() => 0);
}
