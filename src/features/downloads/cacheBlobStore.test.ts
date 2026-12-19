import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cacheBlobStore } from './cacheBlobStore';

/** A minimal in-memory Cache Storage: one bucket, key → Response. */
function fakeCaches() {
  const s = new Map<string, Response>();
  return {
    open: vi.fn().mockResolvedValue({
      match: (k: string) => Promise.resolve(s.get(k)?.clone()),
      // Like the real Cache API, consume the body as it streams.
      put: async (k: string, res: Response) => {
        const bytes = await res.arrayBuffer();
        s.set(k, new Response(bytes, { headers: res.headers }));
      },
      delete: (k: string) => Promise.resolve(s.delete(k)),
    }),
  };
}

describe('cacheBlobStore', () => {
  beforeEach(() => {
    vi.stubGlobal('caches', fakeCaches());
    let n = 0;
    vi.stubGlobal('URL', {
      createObjectURL: vi.fn(() => `blob:mock/${n++}`),
      revokeObjectURL: vi.fn(),
    });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('returns null for a track that was never stored', async () => {
    expect(await cacheBlobStore.blobUrl('a')).toBeNull();
  });

  it('stores a blob and hands back a memoised object URL', async () => {
    await cacheBlobStore.putBlob('a', new Blob(['bytes']));
    const url = await cacheBlobStore.blobUrl('a');
    expect(url).toMatch(/^blob:mock\//);
    expect(await cacheBlobStore.blobUrl('a')).toBe(url); // memoised
    expect(URL.createObjectURL).toHaveBeenCalledTimes(1);
  });

  it('removes a stored blob and revokes its object URL', async () => {
    await cacheBlobStore.putBlob('a', new Blob(['bytes']));
    await cacheBlobStore.blobUrl('a'); // materialise the URL
    await cacheBlobStore.removeBlob('a');
    expect(URL.revokeObjectURL).toHaveBeenCalledOnce();
    expect(await cacheBlobStore.blobUrl('a')).toBeNull();
  });

  it('a sink streams chunks into the cache and the track reads back whole', async () => {
    const sink = cacheBlobStore.openSink('s', 'audio/mpeg');
    await sink.write(new TextEncoder().encode('audio-'));
    await sink.write(new TextEncoder().encode('bytes'));
    expect(await cacheBlobStore.blobUrl('s')).toBeNull(); // not until commit
    await sink.commit();
    const cache = await caches.open('cadence-downloads');
    const stored = await cache.match('/cadence-download/s');
    expect(await stored?.text()).toBe('audio-bytes');
    expect(stored?.headers.get('Content-Type')).toBe('audio/mpeg');
    expect(await cacheBlobStore.blobUrl('s')).toMatch(/^blob:mock\//);
  });

  it('abort leaves nothing behind', async () => {
    const sink = cacheBlobStore.openSink('s', '');
    await sink.write(new TextEncoder().encode('partial'));
    await sink.abort();
    expect(await cacheBlobStore.blobUrl('s')).toBeNull();
  });
});
