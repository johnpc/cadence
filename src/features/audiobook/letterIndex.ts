import type { Book } from './groupBooks';

/** The A–Z index rail's letters: A..Z, then '#' for titles that start with a
 * digit or symbol. */
export const LETTERS: readonly string[] = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ', '#'];

/** The index letter for a title: its first letter, uppercased and stripped of
 * accents ("Émile" → 'E'); anything that doesn't start with a Latin letter
 * ("1984", "¿Qué?") files under '#'. Articles are NOT dropped — the list is
 * sorted by the full title, so "The Hobbit" sits (and is indexed) under T. */
export function indexLetter(title: string): string {
  const first = title
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .charAt(0)
    .toUpperCase();
  return /^[A-Z]$/.test(first) ? first : '#';
}

export interface LetterSection {
  letter: string;
  books: Book[];
}

/** Split an alphabetically-sorted list into runs of books sharing an index
 * letter, in list order (so '#' lands wherever the sort put those titles). */
export function letterSections(books: Book[]): LetterSection[] {
  const sections: LetterSection[] = [];
  for (const book of books) {
    const letter = indexLetter(book.title);
    const last = sections[sections.length - 1];
    if (last && last.letter === letter) last.books.push(book);
    else sections.push({ letter, books: [book] });
  }
  return sections;
}

/** Where a tapped letter should land: itself when it has books, else the
 * nearest letter after it that does (so a tap on an empty "J" still moves on to
 * "K"), else the nearest before it. Null when nothing is available at all. */
export function targetLetter(letter: string, available: ReadonlySet<string>): string | null {
  if (available.has(letter)) return letter;
  const at = LETTERS.indexOf(letter);
  const after = LETTERS.slice(at + 1).find((l) => available.has(l));
  if (after) return after;
  const before = LETTERS.slice(0, Math.max(0, at))
    .reverse()
    .find((l) => available.has(l));
  return before ?? null;
}

/** The rail letter under a pointer at page-y `y`, given the rail's box and the
 * number of letters laid out evenly down it (clamped to the ends, so a finger
 * that drifts off the rail keeps the first/last letter). */
export function letterAtY(rail: { top: number; height: number }, count: number, y: number): number {
  if (count <= 0 || rail.height <= 0) return 0;
  const frac = (y - rail.top) / rail.height;
  return Math.min(count - 1, Math.max(0, Math.floor(frac * count)));
}
