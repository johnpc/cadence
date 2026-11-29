import { describe, expect, it } from 'vitest';
import { mediaKind } from './mediaKind';

describe('mediaKind', () => {
  it('is audiobook only for Jellyfin AudioBook items', () => {
    expect(mediaKind({ Id: 'b', Name: 'Circe', Type: 'AudioBook' })).toBe('audiobook');
    expect(mediaKind({ Id: 't', Name: 'Song', Type: 'Audio' })).toBe('music');
    expect(mediaKind(null)).toBe('music');
    expect(mediaKind(undefined)).toBe('music');
  });
});
