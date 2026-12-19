import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';
import type { BlobSink, BlobStore } from './blobStore';
import { blobToBase64, bytesToBase64 } from './base64';

/**
 * Capacitor Filesystem backend for downloaded audio (native iOS/Android). Files
 * live in the app's Data directory, which — unlike a WKWebView's Cache Storage —
 * is NEVER evicted under storage pressure, so a large offline library survives.
 * The player src is a native file URL run through `convertFileSrc` so the
 * WKWebView can load it.
 *
 * Audio is written as it downloads: bytes accumulate to FLUSH_BYTES, cross the
 * bridge as one base64 piece (writeFile, then appendFile), and the partial file
 * lives under a `.part` name until commit renames it into place — so memory
 * stays flat for a 500 MB audiobook and a half-written file never plays.
 */
const DIR = Directory.Data;
const path = (id: string): string => `downloads/${id}.audio`;
const partPath = (id: string): string => `downloads/${id}.part`;

/** 3 MiB — a multiple of 3, so each piece's base64 concatenates cleanly. */
export const FLUSH_BYTES = 3 * 1024 * 1024;

async function putBlob(id: string, blob: Blob): Promise<void> {
  // Filesystem writes binary as base64 (no Blob API on the native bridge).
  await Filesystem.writeFile({
    path: path(id),
    data: await blobToBase64(blob),
    directory: DIR,
    recursive: true,
  });
}

function openSink(id: string): BlobSink {
  const pending: Uint8Array[] = [];
  let pendingBytes = 0;
  let started = false;

  /** One base64 piece across the bridge: the first creates the .part file. */
  const writePiece = async (bytes: Uint8Array): Promise<void> => {
    const data = bytesToBase64(bytes);
    if (started) {
      await Filesystem.appendFile({ path: partPath(id), data, directory: DIR });
    } else {
      started = true;
      await Filesystem.writeFile({ path: partPath(id), data, directory: DIR, recursive: true });
    }
  };

  return {
    async write(chunk) {
      pending.push(chunk);
      pendingBytes += chunk.length;
      // Flush whole 3-byte-aligned pieces; keep the remainder for the next round.
      while (pendingBytes >= FLUSH_BYTES) {
        const all = concat(pending, pendingBytes);
        pending.length = 0;
        pending.push(all.subarray(FLUSH_BYTES));
        pendingBytes = all.length - FLUSH_BYTES;
        await writePiece(all.subarray(0, FLUSH_BYTES));
      }
    },
    async commit() {
      // The tail — and, for an empty or tiny download, the file itself.
      if (pendingBytes > 0 || !started) await writePiece(concat(pending, pendingBytes));
      pending.length = 0;
      pendingBytes = 0;
      await removeBlob(id); // replace a stale copy, if any
      await Filesystem.rename({ from: partPath(id), to: path(id), directory: DIR });
    },
    async abort() {
      pending.length = 0;
      pendingBytes = 0;
      await Filesystem.deleteFile({ path: partPath(id), directory: DIR }).catch(() => undefined);
    },
  };
}

function concat(parts: Uint8Array[], total: number): Uint8Array {
  if (parts.length === 0) return new Uint8Array(0);
  if (parts.length === 1) return parts[0];
  const out = new Uint8Array(total);
  let offset = 0;
  for (const p of parts) {
    out.set(p, offset);
    offset += p.length;
  }
  return out;
}

async function blobUrl(id: string): Promise<string | null> {
  try {
    const { uri } = await Filesystem.getUri({ path: path(id), directory: DIR });
    // getUri does not check existence; stat does (throws for a missing file).
    await Filesystem.stat({ path: path(id), directory: DIR });
    return Capacitor.convertFileSrc(uri);
  } catch {
    return null; // not downloaded
  }
}

async function removeBlob(id: string): Promise<void> {
  try {
    await Filesystem.deleteFile({ path: path(id), directory: DIR });
  } catch {
    /* already gone — best-effort */
  }
}

export const filesystemBlobStore: BlobStore = { putBlob, openSink, blobUrl, removeBlob };
