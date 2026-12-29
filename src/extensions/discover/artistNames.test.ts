import { describe, expect, it } from 'vitest';
import { findByArtistName, normalizeArtistName, sameArtist } from './artistNames';

describe('artistNames', () => {
  it('normalises case, accents and whitespace', () => {
    expect(normalizeArtistName('  Beyoncé ')).toBe('beyonce');
    expect(normalizeArtistName('The  Tidal\tRoom')).toBe('the tidal room');
  });

  it('sameArtist is accent/case-insensitive and never matches on empty', () => {
    expect(sameArtist('Björk', 'bjork')).toBe(true);
    expect(sameArtist('Ada Vance', 'Ada Vance ')).toBe(true);
    expect(sameArtist('Ada Vance', 'Ada Vince')).toBe(false);
    expect(sameArtist('', '')).toBe(false);
  });

  it('findByArtistName finds the matching row', () => {
    const rows = [{ artistName: 'Copper Kettle' }, { artistName: 'Juniper Fields' }];
    expect(findByArtistName(rows, 'juniper fields')).toBe(rows[1]);
    expect(findByArtistName(rows, 'Nobody')).toBeUndefined();
  });
});
