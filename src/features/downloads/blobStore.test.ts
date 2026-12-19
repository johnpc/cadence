import { afterEach, describe, expect, it, vi } from 'vitest';

const { isNativePlatform } = vi.hoisted(() => ({ isNativePlatform: vi.fn() }));
vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform } }));
vi.mock('./cacheBlobStore', () => ({ cacheBlobStore: { _kind: 'cache' } }));
vi.mock('./filesystemBlobStore', () => ({ filesystemBlobStore: { _kind: 'filesystem' } }));

const kind = (s: unknown): string => (s as { _kind: string })._kind;

describe('loadBlobStore', () => {
  afterEach(() => {
    vi.clearAllMocks();
    vi.resetModules();
  });

  it('uses the filesystem backend on native (never-evicted storage), once', async () => {
    isNativePlatform.mockReturnValue(true);
    const { loadBlobStore: load } = await import('./blobStore');
    expect(kind(await load())).toBe('filesystem');
    expect(await load()).toBe(await load()); // memoised
    expect(isNativePlatform).toHaveBeenCalledTimes(1);
  });

  it('uses the Cache Storage backend on web/PWA', async () => {
    isNativePlatform.mockReturnValue(false);
    const { loadBlobStore: load } = await import('./blobStore');
    expect(kind(await load())).toBe('cache');
  });
});
