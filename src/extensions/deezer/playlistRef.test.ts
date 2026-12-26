import { afterEach, describe, expect, it } from 'vitest';
import { importSources, parseAppleMusicPlaylistId, parsePlaylistRef } from './playlistRef';

afterEach(() => {
  delete window.__CADENCE_CONFIG__;
});

describe('parseAppleMusicPlaylistId', () => {
  it.each([
    ['https://music.apple.com/us/playlist/todays-hits/pl.f4d106fed2bd', 'pl.f4d106fed2bd'],
    ['music.apple.com/gb/playlist/mine/pl.u-AbC123?ls=1', 'pl.u-AbC123'],
    ['  pl.u-AbC123 ', 'pl.u-AbC123'],
    ['https://example.com/playlist/pl.abc', null],
    ['https://music.apple.com/us/album/x/1615584999', null],
    ['', null],
  ])('%s → %s', (raw, id) => {
    expect(parseAppleMusicPlaylistId(raw)).toBe(id);
  });
});

describe('parsePlaylistRef', () => {
  it('takes only Deezer links until the server has Apple Music credentials', () => {
    expect(parsePlaylistRef('pl.abc')).toBeNull();
    expect(parsePlaylistRef('https://www.deezer.com/playlist/42')).toBe('42');
    expect(importSources()).toBe('Deezer');
  });

  it('takes both once Apple Music import is on', () => {
    window.__CADENCE_CONFIG__ = { appleMusicImport: true };
    expect(parsePlaylistRef('pl.abc')).toBe('pl.abc');
    expect(parsePlaylistRef('42')).toBe('42');
    expect(importSources()).toBe('Apple Music or Deezer');
  });
});
