import { describe, expect, it } from 'vitest';
import { blobToBase64 } from './base64';

describe('blobToBase64', () => {
  it('encodes a blob to bare base64 (no data-URL prefix)', async () => {
    const b64 = await blobToBase64(new Blob(['hello']));
    expect(b64).toBe(btoa('hello'));
    expect(b64).not.toContain(',');
    expect(b64).not.toContain('data:');
  });

  it('round-trips binary-ish content', async () => {
    const text = 'audio-bytes-';
    const b64 = await blobToBase64(new Blob([text]));
    // atob→bytes back to the original UTF-8 string.
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    expect(new TextDecoder().decode(bytes)).toBe(text);
  });
});

describe('bytesToBase64', () => {
  it('matches btoa for small input and handles multi-slice input', async () => {
    const { bytesToBase64 } = await import('./base64');
    expect(bytesToBase64(new TextEncoder().encode('hello'))).toBe(btoa('hello'));
    const big = new Uint8Array(0x8000 * 2 + 3).map((_, i) => i % 251);
    const back = Uint8Array.from(atob(bytesToBase64(big)), (c) => c.charCodeAt(0));
    expect(back).toEqual(big);
  });

  it('pieces cut on 3-byte boundaries concatenate into one valid encoding', async () => {
    const { bytesToBase64 } = await import('./base64');
    const all = new Uint8Array(12).map((_, i) => i * 7);
    const joined = bytesToBase64(all.subarray(0, 6)) + bytesToBase64(all.subarray(6));
    expect(joined).toBe(bytesToBase64(all));
  });
});
