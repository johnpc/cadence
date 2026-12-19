import type { BlobSink, BlobStore } from './blobStore';

/**
 * Cache Storage backend for downloaded audio (web/PWA). Bytes live in a
 * `cadence-downloads` cache bucket keyed by a synthetic URL; an in-memory
 * id→objectURL map gives the player a memoised src (creating a new object URL
 * per play would leak). Hydrates the map lazily from the cache on a miss.
 *
 * A track streams straight into the cache: the sink pipes chunks through a
 * TransformStream into `cache.put(key, new Response(stream))`, so the browser
 * writes to disk as bytes arrive instead of us holding the file in memory.
 */
const CACHE = 'cadence-downloads';
const cacheKey = (id: string): string => `/cadence-download/${id}`;

const urls = new Map<string, string>();

async function putBlob(id: string, blob: Blob): Promise<void> {
  const cache = await caches.open(CACHE);
  await cache.put(cacheKey(id), new Response(blob));
}

function openSink(id: string, contentType: string): BlobSink {
  const { readable, writable } = new TransformStream<Uint8Array, Uint8Array>();
  const writer = writable.getWriter();
  // The put consumes the readable as chunks are written; it settles at commit.
  const put = caches
    .open(CACHE)
    .then((cache) =>
      cache.put(
        cacheKey(id),
        new Response(readable, { headers: contentType ? { 'Content-Type': contentType } : {} }),
      ),
    );
  put.catch(() => undefined); // surfaced at commit/abort, not as an unhandled rejection
  return {
    write: (chunk) => writer.write(chunk),
    async commit() {
      await writer.close();
      await put;
      const stale = urls.get(id);
      if (stale) {
        URL.revokeObjectURL(stale);
        urls.delete(id);
      }
    },
    async abort() {
      await writer.abort().catch(() => undefined);
      await put.catch(() => undefined);
      await removeBlob(id);
    },
  };
}

async function blobUrl(id: string): Promise<string | null> {
  const cached = urls.get(id);
  if (cached) return cached;
  if (typeof caches === 'undefined') return null;
  const res = await caches.open(CACHE).then((c) => c.match(cacheKey(id)));
  if (!res) return null;
  const url = URL.createObjectURL(await res.blob());
  urls.set(id, url);
  return url;
}

async function removeBlob(id: string): Promise<void> {
  if (typeof caches !== 'undefined') {
    await caches.open(CACHE).then((c) => c.delete(cacheKey(id)));
  }
  const url = urls.get(id);
  if (url) {
    URL.revokeObjectURL(url);
    urls.delete(id);
  }
}

export const cacheBlobStore: BlobStore = { putBlob, openSink, blobUrl, removeBlob };
