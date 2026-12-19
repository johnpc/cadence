import { Capacitor } from '@capacitor/core';

/**
 * A streaming write of one track's bytes. Chunks are handed over as they
 * arrive from the network and go to durable storage as they come — the whole
 * file is NEVER held in memory. Until `commit` the id reads as not downloaded;
 * `abort` discards the partial bytes. (A single-file audiobook is hundreds of
 * MB; buffering it — three copies over, once as base64 — exhausted the
 * WKWebView and the download failed silently.)
 */
export interface BlobSink {
  write(chunk: Uint8Array): Promise<void>;
  commit(): Promise<void>;
  abort(): Promise<void>;
}

/**
 * Persistent binary storage for downloaded audio, abstracted so the durable
 * backend can differ by platform. Both backends key by track id and hand back a
 * URL an <audio> element can play.
 */
export interface BlobStore {
  /** Persist a small blob (cover art) under a key, in one go. */
  putBlob(id: string, blob: Blob): Promise<void>;
  /** Start a streaming write of a track's audio (see BlobSink). The content
   * type is known from the response headers before the body streams. */
  openSink(id: string, contentType: string): BlobSink;
  /** A playable URL for a stored track, or null if it isn't stored. */
  blobUrl(id: string): Promise<string | null>;
  /** Delete a stored track's bytes (best-effort). */
  removeBlob(id: string): Promise<void>;
}

let loading: Promise<BlobStore> | null = null;

/**
 * The platform's blob store, loaded on first use. On native (iOS/Android) the
 * filesystem backend: files in the app's Data directory are NEVER evicted
 * (WebKit Cache Storage in a WKWebView can be purged under storage pressure,
 * silently losing a big offline library). On web/PWA Cache Storage — the only
 * option there, and what makes the honest offline CI test possible (Chromium
 * runs the web build). Loaded lazily so neither backend (nor the Filesystem
 * plugin glue) sits in the app entry chunk — the store is only touched when a
 * download starts or a downloaded track plays.
 */
export function loadBlobStore(): Promise<BlobStore> {
  loading ??= Capacitor.isNativePlatform()
    ? import('./filesystemBlobStore').then((m) => m.filesystemBlobStore)
    : import('./cacheBlobStore').then((m) => m.cacheBlobStore);
  return loading;
}
