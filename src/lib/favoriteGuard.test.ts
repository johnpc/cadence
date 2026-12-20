import { afterEach, describe, expect, it } from 'vitest';
import {
  __resetFavoriteGuard,
  favoriteWrittenFor,
  forgetFavoriteWritten,
  noteFavoriteWritten,
} from './favoriteGuard';

afterEach(__resetFavoriteGuard);

describe('favoriteGuard', () => {
  it('remembers the last favorite written per item until forgotten', () => {
    expect(favoriteWrittenFor('a')).toBeUndefined();
    noteFavoriteWritten('a', true);
    noteFavoriteWritten('b', false);
    expect(favoriteWrittenFor('a')).toBe(true);
    expect(favoriteWrittenFor('b')).toBe(false);
    noteFavoriteWritten('a', false);
    expect(favoriteWrittenFor('a')).toBe(false);
    forgetFavoriteWritten('a');
    expect(favoriteWrittenFor('a')).toBeUndefined();
    expect(favoriteWrittenFor('b')).toBe(false);
  });
});
