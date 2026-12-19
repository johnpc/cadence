import { afterEach, describe, expect, it, vi } from 'vitest';
import { streamDownload } from './streamDownload';
import type { BlobSink, BlobStore } from './blobStore';

afterEach(() => {
  vi.unstubAllGlobals();
});

/** A store whose sink records writes/commit/abort. */
function recordingStore() {
  const calls: string[] = [];
  const written: Uint8Array[] = [];
  const sink: BlobSink = {
    write: async (c) => {
      written.push(c);
      calls.push('write');
    },
    commit: async () => {
      calls.push('commit');
    },
    abort: async () => {
      calls.push('abort');
    },
  };
  const store: BlobStore = {
    openSink: vi.fn(() => sink),
    putBlob: vi.fn(),
    blobUrl: vi.fn(),
    removeBlob: vi.fn(),
  };
  return { store, calls, written };
}

/** A Response that streams `chunks` one read at a time with a Content-Length. */
function streaming(chunks: Uint8Array[], total?: number): Response {
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const c of chunks) controller.enqueue(c);
      controller.close();
    },
  });
  const headers: Record<string, string> = { 'Content-Type': 'audio/mpeg' };
  if (total !== undefined) headers['Content-Length'] = String(total);
  return new Response(body, { status: 200, headers });
}

describe('streamDownload', () => {
  it('streams every chunk into the sink, reports progress, then commits', async () => {
    const chunks = [new Uint8Array(4), new Uint8Array(4), new Uint8Array(2)];
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(streaming(chunks, 10)));
    const { store, calls, written } = recordingStore();
    const progress: number[] = [];
    await streamDownload('u', store, 'id', (f) => progress.push(f));
    expect(store.openSink).toHaveBeenCalledWith('id', 'audio/mpeg');
    expect(written.reduce((n, c) => n + c.length, 0)).toBe(10);
    expect(calls).toEqual(['write', 'write', 'write', 'commit']);
    expect(progress).toEqual([0.4, 0.8, 1, 1]);
  });

  it('without Content-Length only the final 1 is reported', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(streaming([new Uint8Array(3)])));
    const { store } = recordingStore();
    const progress: number[] = [];
    await streamDownload('u', store, 'id', (f) => progress.push(f));
    expect(progress).toEqual([1]);
  });

  it('throws on a non-ok response before opening a sink', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('', { status: 404 })));
    const { store } = recordingStore();
    await expect(streamDownload('u', store, 'id', () => {})).rejects.toThrow(
      'download failed: 404',
    );
    expect(store.openSink).not.toHaveBeenCalled();
  });

  it('aborts the sink and rethrows when the stream breaks mid-way', async () => {
    let pulls = 0;
    const body = new ReadableStream<Uint8Array>({
      pull(controller) {
        // First read delivers a chunk; the next one fails like a dropped link.
        if (pulls++ === 0) controller.enqueue(new Uint8Array(2));
        else controller.error(new Error('connection reset'));
      },
    });
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response(body, { status: 200, headers: {} })),
    );
    const { store, calls } = recordingStore();
    await expect(streamDownload('u', store, 'id', () => {})).rejects.toThrow('connection reset');
    expect(calls).toEqual(['write', 'abort']);
  });

  it('handles a body-less response by writing the buffered bytes once', async () => {
    const res = {
      ok: true,
      status: 200,
      body: null,
      headers: new Headers(),
      arrayBuffer: () => Promise.resolve(new Uint8Array([1, 2, 3]).buffer),
    } as unknown as Response;
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(res));
    const { store, calls, written } = recordingStore();
    await streamDownload('u', store, 'id', () => {});
    expect(calls).toEqual(['write', 'commit']);
    expect(Array.from(written[0])).toEqual([1, 2, 3]);
  });
});
