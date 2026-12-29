import { describe, expect, it } from 'vitest';
import { artistNameKey } from './artistName';

describe('artistNameKey', () => {
  it('lower-cases, strips accents and collapses whitespace', () => {
    expect(artistNameKey('Mötley  Crüe')).toBe('motley crue');
    expect(artistNameKey(' ADA VANCE\n')).toBe('ada vance');
  });
});
