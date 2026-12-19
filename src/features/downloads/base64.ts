/**
 * Convert a Blob to a base64 string (no `data:...;base64,` prefix) — the form
 * Capacitor Filesystem's writeFile expects for binary data, since the native
 * bridge can't carry a Blob. Uses FileReader (available in the WKWebView).
 * For SMALL blobs only (cover art): a track's audio streams through
 * bytesToBase64 chunk by chunk instead.
 */
export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error ?? new Error('read failed'));
    reader.onload = () => {
      const result = String(reader.result);
      // Strip the "data:<mime>;base64," prefix FileReader prepends.
      const comma = result.indexOf(',');
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.readAsDataURL(blob);
  });
}

/** btoa needs a "binary string"; build it in slices so a multi-MB chunk never
 * hits the argument-count limit of String.fromCharCode.apply. */
const SLICE = 0x8000;

/** Base64 of raw bytes, synchronously. Callers that split a stream into chunks
 * must cut on 3-byte boundaries (see filesystemBlobStore) so the pieces
 * concatenate into one valid base64 file. */
export function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += SLICE) {
    binary += String.fromCharCode(...bytes.subarray(i, i + SLICE));
  }
  return btoa(binary);
}
