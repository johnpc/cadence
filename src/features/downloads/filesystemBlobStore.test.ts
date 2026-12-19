import { afterEach, describe, expect, it, vi } from 'vitest';

const fs = vi.hoisted(() => ({
  writeFile: vi.fn().mockResolvedValue(undefined),
  appendFile: vi.fn().mockResolvedValue(undefined),
  rename: vi.fn().mockResolvedValue(undefined),
  stat: vi.fn().mockResolvedValue({ size: 1 }),
  getUri: vi.fn(),
  deleteFile: vi.fn().mockResolvedValue(undefined),
}));
vi.mock('@capacitor/filesystem', () => ({ Filesystem: fs, Directory: { Data: 'DATA' } }));
vi.mock('@capacitor/core', () => ({
  Capacitor: { convertFileSrc: (uri: string) => `capacitor://localhost/_capacitor_file_${uri}` },
}));

import { filesystemBlobStore, FLUSH_BYTES } from './filesystemBlobStore';

const decode = (b64: string) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
const same = (a: Uint8Array, b: Uint8Array) => Buffer.from(a).equals(Buffer.from(b));
/** Reassemble what reached the .part file across writeFile + appendFile calls. */
function partBytes(): Uint8Array {
  const pieces = [...fs.writeFile.mock.calls, ...fs.appendFile.mock.calls]
    .filter(([o]) => (o as { path: string }).path === 'downloads/t.part')
    .map(([o]) => decode((o as { data: string }).data));
  const out = new Uint8Array(pieces.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of pieces) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

describe('filesystemBlobStore', () => {
  afterEach(() => {
    vi.clearAllMocks();
    fs.stat.mockResolvedValue({ size: 1 });
  });

  it('putBlob writes base64 under downloads/<id>.audio (recursive)', async () => {
    await filesystemBlobStore.putBlob('art:1', new Blob(['ABC']));
    expect(fs.writeFile).toHaveBeenCalledWith({
      path: 'downloads/art:1.audio',
      data: btoa('ABC'),
      directory: 'DATA',
      recursive: true,
    });
  });

  it('a sink streams pieces to a .part file in 3-byte-aligned flushes, then renames it', async () => {
    const sink = filesystemBlobStore.openSink('t', 'audio/mpeg');
    const data = new Uint8Array(FLUSH_BYTES * 2 + 9).map((_, i) => (i * 13) & 0xff);
    // Chunks of odd sizes so flush boundaries never coincide with chunk edges.
    let at = 0;
    for (const size of [FLUSH_BYTES - 1, 7, FLUSH_BYTES, 1, 2]) {
      await sink.write(data.subarray(at, at + size));
      at += size;
    }
    expect(at).toBe(data.length);
    // Two full pieces flushed during write (first creates the file, second appends),
    // with the 9-byte tail still pending.
    expect(fs.writeFile).toHaveBeenCalledTimes(1);
    expect(fs.appendFile).toHaveBeenCalledTimes(1);
    expect(fs.rename).not.toHaveBeenCalled();
    await sink.commit();
    expect(fs.appendFile).toHaveBeenCalledTimes(2); // the tail
    expect(same(partBytes(), data)).toBe(true);
    expect(fs.rename).toHaveBeenCalledWith({
      from: 'downloads/t.part',
      to: 'downloads/t.audio',
      directory: 'DATA',
    });
    expect(fs.writeFile).toHaveBeenCalledWith(
      expect.objectContaining({ path: 'downloads/t.part', recursive: true }),
    );
  });

  it('a tiny download is written once at commit', async () => {
    const sink = filesystemBlobStore.openSink('t', '');
    await sink.write(new TextEncoder().encode('hi'));
    expect(fs.writeFile).not.toHaveBeenCalled();
    await sink.commit();
    expect(fs.writeFile).toHaveBeenCalledTimes(1);
    expect(same(partBytes(), new TextEncoder().encode('hi'))).toBe(true);
    expect(fs.rename).toHaveBeenCalledTimes(1);
  });

  it('abort discards the partial file and never renames', async () => {
    const sink = filesystemBlobStore.openSink('t', '');
    await sink.write(new Uint8Array(FLUSH_BYTES));
    await sink.abort();
    expect(fs.deleteFile).toHaveBeenCalledWith({ path: 'downloads/t.part', directory: 'DATA' });
    expect(fs.rename).not.toHaveBeenCalled();
    fs.deleteFile.mockRejectedValueOnce(new Error('gone'));
    await expect(filesystemBlobStore.openSink('u', '').abort()).resolves.toBeUndefined();
  });

  it('returns a WKWebView-playable src for a stored file', async () => {
    fs.getUri.mockResolvedValueOnce({ uri: 'file:///data/downloads/track1.audio' });
    const url = await filesystemBlobStore.blobUrl('track1');
    expect(url).toBe('capacitor://localhost/_capacitor_file_file:///data/downloads/track1.audio');
  });

  it('returns null when the file is missing (stat throws)', async () => {
    fs.getUri.mockResolvedValueOnce({ uri: 'file:///data/downloads/nope.audio' });
    fs.stat.mockRejectedValueOnce(new Error('not found'));
    expect(await filesystemBlobStore.blobUrl('nope')).toBeNull();
  });

  it('deletes the file, swallowing a missing-file error', async () => {
    await filesystemBlobStore.removeBlob('track1');
    expect(fs.deleteFile).toHaveBeenCalledWith({
      path: 'downloads/track1.audio',
      directory: 'DATA',
    });
    fs.deleteFile.mockRejectedValueOnce(new Error('gone'));
    await expect(filesystemBlobStore.removeBlob('track1')).resolves.toBeUndefined();
  });
});
