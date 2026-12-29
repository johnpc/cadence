import type { Book } from './groupBooks';
import { parseSeriesFromTitle } from './parseSeriesFromTitle';

/** Where a book sits in its series. `position` is unknown (null) when the
 * server knows the series but not the number. */
export interface SeriesInfo {
  name: string;
  position: number | null;
  /** The book's title without the series text, for rows under a series heading
   * ("Cibola Burn", not "The Expanse, Book 4: Cibola Burn"). */
  title: string;
}

/** What the CadenceConfig plugin knows about one book's series (from Hardcover). */
export interface SeriesEntry {
  SeriesName: string | null;
  SeriesPosition: number | null;
}

/** A function answering "which series is this book in?" — built once per
 * render from the plugin's data and shared by the list and the detail page. */
export type SeriesResolver = (book: Book) => SeriesInfo | null;

/** The series for a book: the server's data when it names one (Hardcover is
 * authoritative), else whatever the title spells out, else none. */
export function resolveSeries(
  book: Book,
  entry: SeriesEntry | null | undefined,
): SeriesInfo | null {
  const name = entry?.SeriesName?.trim();
  const parsed = parseSeriesFromTitle(book.title);
  if (name) {
    return {
      name,
      position: entry?.SeriesPosition ?? parsed?.position ?? null,
      title: parsed?.title ?? book.title,
    };
  }
  return parsed;
}

export interface SeriesMember {
  book: Book;
  position: number | null;
  /** The short title to show under the series heading. */
  title: string;
}

export interface SeriesGroup {
  name: string;
  /** In reading order: by position, unknown positions last, then A–Z. */
  members: SeriesMember[];
}

export interface SeriesIndex {
  /** Every series with at least one book in the library, A–Z by name. */
  series: SeriesGroup[];
  /** Books in no series, in their incoming order. */
  standalone: Book[];
}

const byName = (a: string, b: string) => a.localeCompare(b, undefined, { sensitivity: 'base' });

function byReadingOrder(a: SeriesMember, b: SeriesMember): number {
  if (a.position !== null && b.position !== null && a.position !== b.position)
    return a.position - b.position;
  if (a.position === null && b.position !== null) return 1;
  if (a.position !== null && b.position === null) return -1;
  return byName(a.title, b.title);
}

/** Group a library into series (keyed case-insensitively by name) and the
 * standalone remainder. Pure. */
export function buildSeriesIndex(books: Book[], seriesOf: SeriesResolver): SeriesIndex {
  const groups = new Map<string, SeriesGroup>();
  const standalone: Book[] = [];
  for (const book of books) {
    const info = seriesOf(book);
    if (!info) {
      standalone.push(book);
      continue;
    }
    const key = info.name.toLowerCase();
    const group = groups.get(key) ?? { name: info.name, members: [] };
    group.members.push({ book, position: info.position, title: info.title });
    groups.set(key, group);
  }
  const series = [...groups.values()]
    .map((g) => ({ ...g, members: [...g.members].sort(byReadingOrder) }))
    .sort((a, b) => byName(a.name, b.name));
  return { series, standalone };
}

/** "#2" / "#2.5" for a known position, '' for none. */
export function formatPosition(position: number | null): string {
  return position === null ? '' : `#${position}`;
}

/** The series heading's count: "3 of 5 in your library" when the highest known
 * position says the library has gaps, else "3 books" / "1 book". */
export function seriesCountLabel(group: SeriesGroup): string {
  const n = group.members.length;
  const highest = Math.max(0, ...group.members.map((m) => m.position ?? 0));
  if (Number.isInteger(highest) && highest > n) return `${n} of ${highest} in your library`;
  return n === 1 ? '1 book' : `${n} books`;
}

/** The library's members of `book`'s series, in reading order (including the
 * book itself), or [] when it is in no series. */
export function seriesMembersOf(book: Book, index: SeriesIndex, seriesOf: SeriesResolver) {
  const info = seriesOf(book);
  if (!info) return [];
  const key = info.name.toLowerCase();
  return index.series.find((g) => g.name.toLowerCase() === key)?.members ?? [];
}

/** The member right after `book` in its series — the next position the library
 * actually has (a gap is skipped) — or null. Never guesses a title the library
 * lacks. The member carries the short title to show. */
export function nextInSeries(book: Book, members: SeriesMember[]): SeriesMember | null {
  const at = members.findIndex((m) => m.book.id === book.id);
  if (at < 0 || members[at].position === null) return null;
  return members.slice(at + 1).find((m) => m.position !== null) ?? null;
}

/** The member right before `book` in its series, or null. */
export function previousInSeries(book: Book, members: SeriesMember[]): SeriesMember | null {
  const at = members.findIndex((m) => m.book.id === book.id);
  if (at <= 0 || members[at].position === null) return null;
  return [...members.slice(0, at)].reverse().find((m) => m.position !== null) ?? null;
}
