import { displayTitle } from './bookTitle';

/**
 * Series detection from a book's TITLE alone — the fallback for a server
 * without the CadenceConfig plugin (whose Hardcover data wins when present,
 * see seriesIndex.resolveSeries). Audiobook files are commonly titled with
 * their series, in a handful of shapes:
 *
 *   "A Drop of Corruption (Shadow of the Leviathan, Book 2)"
 *   "Heir of Fire (Throne of Glass #3)"  ·  "(Dune, Vol. 2)"  ·  "(Wayward Pines Book 1)"
 *   "Oathbringer: The Stormlight Archive, Book 3"
 *   "The Expanse, Book 4: Cibola Burn"
 *   "Discworld 02 - The Light Fantastic"
 *
 * Conservative on purpose: an ordinary parenthetical ("(Unabridged)",
 * "(Narrated by X)", a year) has no series marker and is left alone; a bare
 * "(Part 2)" names no series; the marker must be a whole word ("Facebook 2" is
 * not "Face, Book 2"); and a hyphen only separates when it stands alone between
 * spaces ("Spider-Man, Book 2" and "Half-Blood Prince, Book 6" stay titles).
 */

export interface ParsedSeries {
  /** The series name as written in the title. */
  name: string;
  /** The book's place in the series (decimals allowed: "#2.5"). */
  position: number;
  /** The title with the series text removed ("A Drop of Corruption"). */
  title: string;
}

/** "Book 2" · "Bk. 2" · "Vol. 2" · "Volume 2" · "#2" — the whole-word marker
 * that turns a name into a series reference. Captures the number. */
const MARKER = String.raw`(?:\b(?:book|bk\.?|vol\.?|volume)\s*|#\s*)(\d+(?:\.\d+)?)`;
/** What separates a title from its series: a colon or dash, or a hyphen that
 * stands alone between spaces (never the hyphen inside "Half-Blood"). */
const SEP = String.raw`(?:\s*[:–—]\s*|\s+-\s+)`;
/** A series name: no colons or commas, at least one letter. */
const NAME = String.raw`([^:,]*?[A-Za-z][^:,]*?)`;

/** "(Series Name, Book 2)" / "(Series Name #2)" anywhere in the title. */
const PARENTHETICAL = new RegExp(
  String.raw`\s*\(\s*([^()]*?[A-Za-z][^()]*?)\s*,?\s*${MARKER}\s*\)`,
  'i',
);
/** "Title: Series Name, Book 2" — the series after the LAST separator (so a
 * title that itself has a colon keeps it: "Agatha Christie: Styles - Poirot,
 * Book 1" → series "Poirot"). */
const TRAILING = new RegExp(String.raw`^(.*\S)${SEP}${NAME}\s*,?\s*${MARKER}\s*$`, 'i');
/** "Series Name, Book 2: Title" — a leading series before a separator. */
const LEADING = new RegExp(String.raw`^${NAME}\s*,?\s*${MARKER}${SEP}(\S.*)$`, 'i');
/** "Series Name 02 - Title" — a ZERO-PADDED two-digit number before " - ": the
 * padding is what marks a file-naming convention ("Apollo 13 - The Story" is a
 * title, "Discworld 02 - The Light Fantastic" is a series). */
const NUMBERED = /^([^-:]*?[A-Za-z][^-:]*?)\s+(0\d)\s+-\s+(\S.*)$/;

const clean = (s: string) => s.replace(/\s+/g, ' ').trim();

function result(name: string, position: string, title: string): ParsedSeries | null {
  const n = clean(name);
  const t = clean(title);
  // "the", "a" etc. alone are not a series; neither is an empty remainder.
  if (n.length < 2 || !/[A-Za-z]/.test(n) || !t) return null;
  return { name: n, position: Number(position), title: t };
}

/** The series a title spells out, or null when it names none. Release
 * qualifiers ("(Unabridged)", "[B0…]", "- A Novel") are dropped first, so they
 * can sit after the series text. Pure. */
export function parseSeriesFromTitle(raw: string): ParsedSeries | null {
  const title = clean(displayTitle(raw));
  const paren = PARENTHETICAL.exec(title);
  if (paren) return result(paren[1], paren[2], title.replace(paren[0], ''));
  const trailing = TRAILING.exec(title);
  if (trailing) return result(trailing[2], trailing[3], trailing[1]);
  const leading = LEADING.exec(title);
  if (leading) return result(leading[1], leading[2], leading[3]);
  const numbered = NUMBERED.exec(title);
  if (numbered) return result(numbered[1], numbered[2], numbered[3]);
  return null;
}
