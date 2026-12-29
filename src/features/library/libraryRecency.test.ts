import { describe, expect, it } from 'vitest';
import { libraryRecency } from './libraryRecency';

describe('libraryRecency', () => {
  it('keeps every play stamp when nothing was added to', () => {
    expect(libraryRecency({ a: 10, b: 20 }, {})).toEqual({ a: 10, b: 20 });
  });

  it('lets a just-created (never played) playlist rank by its creation stamp', () => {
    expect(libraryRecency({ a: 10 }, { fresh: 99 })).toEqual({ a: 10, fresh: 99 });
  });

  it('per id, the later of last-played and last-added wins', () => {
    expect(libraryRecency({ a: 10, b: 50 }, { a: 30, b: 20 })).toEqual({ a: 30, b: 50 });
  });

  it('does not mutate its inputs', () => {
    const plays = { a: 1 };
    libraryRecency(plays, { a: 5 });
    expect(plays).toEqual({ a: 1 });
  });
});
