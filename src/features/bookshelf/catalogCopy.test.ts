// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { catalogIntro, catalogSorts } from './catalogCopy';

describe('catalogCopy', () => {
  it('offers A–Z and Recently added, plus Top rated only with scores', () => {
    expect(catalogSorts(false).map((s) => s.value)).toEqual(['alpha', 'added']);
    expect(catalogSorts(true).map((s) => s.value)).toEqual(['alpha', 'added', 'score']);
  });

  it('counts the catalog and the shelf in one line', () => {
    expect(catalogIntro(219, 12)).toBe(
      '219 books on Cadence · 12 on your bookshelf. Add the ones you want.',
    );
    expect(catalogIntro(1, 0)).toBe(
      '1 book on Cadence · 0 on your bookshelf. Add the ones you want.',
    );
  });
});
