import { describe, expect, it } from 'vitest';
import { LETTERS, indexLetter, letterAtY, letterSections, targetLetter } from './letterIndex';
import type { Book } from './groupBooks';
import type { JellyfinItem } from '../../lib/jellyfinTypes';

const book = (title: string): Book => ({
  id: title,
  title,
  book: { Id: title, Name: title, Type: 'AudioBook' } as JellyfinItem,
  parts: [],
});

describe('indexLetter', () => {
  it('takes the first letter, uppercased', () => {
    expect(indexLetter('dune')).toBe('D');
    expect(indexLetter('The Hobbit')).toBe('T');
  });

  it('strips accents and whitespace', () => {
    expect(indexLetter('  Émile')).toBe('E');
  });

  it('files digits, symbols and non-Latin titles under #', () => {
    expect(indexLetter('1984')).toBe('#');
    expect(indexLetter('¿Qué?')).toBe('#');
    expect(indexLetter('東京')).toBe('#');
    expect(indexLetter('')).toBe('#');
  });
});

describe('letterSections', () => {
  it('groups consecutive books by letter, in list order', () => {
    const sections = letterSections([book('Anna'), book('Atlas'), book('Beloved'), book('1984')]);
    expect(sections.map((s) => [s.letter, s.books.length])).toEqual([
      ['A', 2],
      ['B', 1],
      ['#', 1],
    ]);
  });

  it('is empty for no books', () => {
    expect(letterSections([])).toEqual([]);
  });
});

describe('targetLetter', () => {
  const available = new Set(['B', 'D', '#']);

  it('returns the letter itself when it has books', () => {
    expect(targetLetter('D', available)).toBe('D');
  });

  it('falls forward to the next letter with books', () => {
    expect(targetLetter('C', available)).toBe('D');
    expect(targetLetter('E', available)).toBe('#');
  });

  it('falls back to the previous letter when nothing follows', () => {
    expect(targetLetter('#', new Set(['B']))).toBe('B');
  });

  it('is null when no letter has books', () => {
    expect(targetLetter('A', new Set())).toBeNull();
  });
});

describe('letterAtY', () => {
  const rail = { top: 100, height: LETTERS.length * 10 };

  it('maps a y position to the letter laid out there', () => {
    expect(letterAtY(rail, LETTERS.length, 100)).toBe(0);
    expect(letterAtY(rail, LETTERS.length, 125)).toBe(2);
    expect(letterAtY(rail, LETTERS.length, 100 + rail.height - 1)).toBe(LETTERS.length - 1);
  });

  it('clamps a pointer that drifts off either end', () => {
    expect(letterAtY(rail, LETTERS.length, 0)).toBe(0);
    expect(letterAtY(rail, LETTERS.length, 10_000)).toBe(LETTERS.length - 1);
  });

  it('is 0 for a degenerate rail', () => {
    expect(letterAtY({ top: 0, height: 0 }, 27, 50)).toBe(0);
    expect(letterAtY(rail, 0, 50)).toBe(0);
  });
});
