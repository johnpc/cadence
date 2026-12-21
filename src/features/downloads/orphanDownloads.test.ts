// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';

vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => false } }));
vi.mock('@capacitor/filesystem', () => ({
  Filesystem: { readdir: () => Promise.resolve({ files: [] }) },
  Directory: { Data: 'DATA' },
}));
vi.mock('../../lib/jellyfinItems', () => ({ getItemsByIds: () => Promise.resolve([]) }));
vi.mock('../../lib/sessionStore', () => ({ getSession: () => null }));
vi.mock('./downloadIndex', () => ({ addToIndex: vi.fn(), indexedIds: () => new Set() }));

import {
  adoptOrphanDownloads,
  adoptOrphanDownloadsOnDevice,
  orphanIdsOnDisk,
} from './orphanDownloads';

const A = '0025483c4ef83f0e1e68fca73d05b6f3';
const B = '019751fe04463a3c9ffa20e62ce398ee';

describe('orphan downloads', () => {
  it('finds audio files whose id is not in the index, ignoring parts and art', () => {
    const files = [`${A}.audio`, `${B}.audio`, `${B}.part`, `art:${A}.audio`, 'junk.txt'];
    expect(orphanIdsOnDisk(files, new Set([B]))).toEqual([A]);
    expect(orphanIdsOnDisk(files, new Set([A, B]))).toEqual([]);
  });

  it('adopts the orphans the server still knows and leaves the rest alone', async () => {
    const adopt = vi.fn();
    const lookup = vi.fn((ids: string[]) =>
      Promise.resolve(ids.filter((id) => id === A).map((Id) => ({ Id, Name: 'Song' }))),
    );
    const n = await adoptOrphanDownloads({
      listFiles: () => Promise.resolve([`${A}.audio`, `${B}.audio`]),
      lookup,
      indexed: () => new Set(),
      adopt,
    });
    expect(n).toBe(1);
    expect(lookup).toHaveBeenCalledWith([A, B]);
    expect(adopt).toHaveBeenCalledWith({ Id: A, Name: 'Song' });
  });

  it('does nothing when there is nothing on disk to adopt', async () => {
    const lookup = vi.fn();
    const n = await adoptOrphanDownloads({
      listFiles: () => Promise.resolve([]),
      lookup,
      indexed: () => new Set(),
      adopt: vi.fn(),
    });
    expect(n).toBe(0);
    expect(lookup).not.toHaveBeenCalled();
  });

  it('is a no-op off the native app or signed out', async () => {
    expect(await adoptOrphanDownloadsOnDevice()).toBe(0);
  });
});
