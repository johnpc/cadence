import type { BlobStore } from './blobStore';

/**
 * Download a URL straight into a BlobStore, reporting progress (0..1) as
 * chunks arrive. The body is streamed chunk by chunk into the store's sink —
 * nothing accumulates in memory, whatever the file size. Progress uses the
 * Content-Length header; without one (a transcoded stream) only the final 1 is
 * reported. Throws on a non-ok response or a broken stream, after discarding
 * the partial bytes, so the caller can retry/fail and the id never reads as
 * downloaded.
 */
export async function streamDownload(
  url: string,
  store: BlobStore,
  id: string,
  onProgress: (fraction: number) => void,
): Promise<void> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`download failed: ${res.status}`);
  const sink = store.openSink(id, res.headers.get('Content-Type') ?? '');
  try {
    const total = Number(res.headers.get('Content-Length') ?? 0);
    if (!res.body) {
      await sink.write(new Uint8Array(await res.arrayBuffer()));
    } else {
      const reader = res.body.getReader();
      let received = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          await sink.write(value);
          received += value.length;
          if (total) onProgress(Math.min(received / total, 1));
        }
      }
    }
    await sink.commit();
    onProgress(1);
  } catch (err) {
    await sink.abort();
    throw err;
  }
}
