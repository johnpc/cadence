import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { getItemsByIds } from '../../lib/jellyfinItems';
import { getSession, onSessionChange } from '../../lib/sessionStore';
import { addToIndex, indexedIds } from './downloadIndex';
import { log } from '../../lib/diagnostics/diagnosticsStore';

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
  const files = await deps.listFiles();
  const orphans = orphanIdsOnDisk(files, deps.indexed());
  log('download', 'adopt scan', { files: String(files.length), orphans: String(orphans.length) });
  if (!orphans.length) return 0;
  const items = await deps.lookup(orphans);
  log('download', 'adopt lookup', { found: String(items.length) });
  for (const item of items) deps.adopt(item);
  return items.length;
}

const realDeps: OrphanDeps = {
  listFiles: async () => {
    try {
      const { files } = await Filesystem.readdir({ path: 'downloads', directory: Directory.Data });
      return files.map((f) => f.name);
    } catch (err) {
      log('download', 'adopt readdir failed', { error: String(err) });
      return [];
    }
  },
  lookup: (ids) => getItemsByIds(ids),
  indexed: indexedIds,
  adopt: (item) => addToIndex(item as Parameters<typeof addToIndex>[0]),
};

/** iOS app: adopt once the session is there (at boot it usually is not yet —
 * the resume runs before the token resolves — so wait for it once). Best-effort. */
export function adoptOrphanDownloadsOnDevice(deps: OrphanDeps = realDeps): Promise<number> {
  if (!Capacitor.isNativePlatform()) return Promise.resolve(0);
  const run = () =>
    adoptOrphanDownloads(deps).catch((err) => {
      log('download', 'adopt failed', { error: String(err) });
      return 0;
    });
  if (getSession()?.token) return run();
  return new Promise((resolve) => {
    const off = onSessionChange(() => {
      if (!getSession()?.token) return;
      off();
      void run().then(resolve);
    });
  });
}
