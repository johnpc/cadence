import { describe, expect, it } from 'vitest';
import { bookKey, normalizeBookTitle } from './bookKey';

describe('bookKey', () => {
  it('normalises case, accents, punctuation and drops a subtitle', () => {
    expect(normalizeBookTitle('  The  Salt Road: A Novel ')).toBe('the salt road');
    expect(normalizeBookTitle('Café Society (Unabridged)')).toBe('cafe society');
    expect(normalizeBookTitle("Ender's Game")).toBe('ender s game');
  });

  it('keys a book by title and author, tolerating an unknown author', () => {
    expect(bookKey('The Salt Road', 'Mira Castellan')).toBe('the salt road|mira castellan');
    expect(bookKey('THE SALT ROAD: deluxe', 'mira castellán')).toBe('the salt road|mira castellan');
    expect(bookKey('Dune', null)).toBe('dune|');
    expect(bookKey('Dune', undefined)).toBe('dune|');
  });
});
