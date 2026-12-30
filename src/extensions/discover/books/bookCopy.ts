/** The book half of the Discover copy matrix — a book card's kicker, status and
 * ONE action, plus the editions sheet's and BookGrab banner's words — as pure
 * functions tested once. Vocabulary from the contract: "on Cadence" = in the
 * Books library, "Add to Cadence" = pick an edition via BookGrab, sources are
 * named ("Trending on Hardcover" / "Trending on Open Library", editions "via
 * BookGrab"). */
import { audioLengthLabel } from '../../../features/audiobook/bookLength';
import { releaseDateLabel, type CardAction, type CardCopy } from '../discoverCopy';
import type { BookEdition, BookGrabStatus, CommunityItem, DiscoverBook } from './bookDiscoverTypes';

/** Which shelf a card sits on: trending, new from an author on Cadence, a
 * popular new release, or a search result. */
export type BookContext = 'trending' | 'new' | 'popular' | 'search';

/** What a card's copy needs to know about the book. */
export type BookFacts = Pick<DiscoverBook, 'Source' | 'Year' | 'Availability' | 'HasAudiobook'> &
  Partial<Pick<DiscoverBook, 'ReleaseDate'>>;

/** Whether a book can be added right now: BookGrab is ready, or it has a
 * problem (button stays, disabled, so the user sees it is not them), or the
 * server offers no book requests at all (no button). */
export type BookAddState = 'enabled' | 'disabled' | 'hidden';

const OPEN: CardAction = { kind: 'open', label: 'Open' };
const ADD: CardAction = { kind: 'add', label: 'Add to Cadence' };
const SHELVE: CardAction = { kind: 'shelve', label: 'Add to bookshelf' };

/** Where a book stands with THIS reader's bookshelf: on it, on Cadence but not
 * on it (one tap adds it), not on Cadence but the server keeps bookshelves
 * ('kept' — a requested book will land there), or no bookshelves at all ('none'). */
export type ShelfStanding = 'shelved' | 'unshelved' | 'kept' | 'none';
const CANT_ADD: CardAction = { kind: 'add', label: 'Can’t add right now' };

/** Pure: how "Add to Cadence" behaves given the bookGrab flag and BookGrab's health. */
export function bookAddState(
  grabOffered: boolean,
  status: Pick<BookGrabStatus, 'State'> | undefined,
): BookAddState {
  if (!grabOffered || status?.State === 'NotConfigured') return 'hidden';
  if (status && status.State !== 'Ready') return 'disabled';
  return 'enabled';
}

/** The catalogue a book came from, in words. */
export function sourceName(source: DiscoverBook['Source']): string {
  return source === 'Hardcover' ? 'Hardcover' : 'Open Library';
}

/** A book card's kicker: where it came from. A popular new release names its
 * day ("New release · Dec 12") when the source knows it, else its year. */
export function bookKicker(context: BookContext, book: BookFacts): string {
  if (context === 'trending') return `Trending on ${sourceName(book.Source)}`;
  if (context === 'search') return 'Book';
  const when =
    (context === 'popular' ? releaseDateLabel(book.ReleaseDate ?? null) : null) ??
    (book.Year ? String(book.Year) : null);
  return when ? `New release · ${when}` : 'New release';
}

/** The book page's kicker. */
export function bookDetailKicker(year: number | null): string {
  return year ? `Book · ${year}` : 'Book';
}

/** A book card: trending, a new release from an author on Cadence, or a search
 * result. The status sentence never changes with BookGrab's health; only the
 * button does. A book already on Cadence says whether it is on YOUR bookshelf
 * — and offers to put it there in one tap — when the server keeps bookshelves. */
export function bookCopy(
  context: BookContext,
  book: BookFacts,
  add: BookAddState,
  shelf: ShelfStanding = 'none',
): CardCopy {
  const kicker = bookKicker(context, book);
  if (book.Availability === 'OnCadence') {
    if (shelf === 'shelved') return { kicker, status: 'On your bookshelf', action: OPEN };
    if (shelf === 'unshelved') return { kicker, status: 'Already on Cadence', action: SHELVE };
    return { kicker, status: 'Already on Cadence', action: OPEN };
  }
  if (book.Availability === 'BeingAdded') {
    const status =
      shelf === 'none'
        ? 'Being added to Cadence'
        : 'Being added to Cadence · coming to your bookshelf';
    return { kicker, status, action: null };
  }
  if (book.HasAudiobook === false) {
    return { kicker, status: 'No audiobook edition exists yet', action: null };
  }
  const action = add === 'hidden' ? null : add === 'disabled' ? CANT_ADD : ADD;
  return { kicker, status: 'Not on Cadence yet', action };
}

/** The "From the community" kicker. */
export const COMMUNITY_KICKER = 'From the community';

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

/** One sentence for what readers did with a book — "3 readers have finished
 * this", "mara gave this 5 stars", "You and 1 other are reading this". Pure. */
export function communitySentence(
  item: Pick<CommunityItem, 'Kind' | 'Readers' | 'UserName' | 'Rating' | 'Mine'>,
): string {
  const others = Math.max(0, item.Readers - 1);
  if (item.Kind === 'Finished') {
    if (item.Mine) {
      return others === 0
        ? 'You finished this'
        : `You and ${others} ${plural(others, 'other', 'others')} have finished this`;
    }
    return `${item.Readers} ${plural(item.Readers, 'reader has', 'readers have')} finished this`;
  }
  if (item.Kind === 'Reading') {
    if (item.Mine) {
      return others === 0
        ? 'You’re reading this'
        : `You and ${others} ${plural(others, 'other', 'others')} are reading this`;
    }
    return `${item.Readers} ${plural(item.Readers, 'reader is', 'readers are')} reading this now`;
  }
  if (item.Kind === 'Rated') {
    const stars = `${item.Rating ?? 0} ${plural(item.Rating ?? 0, 'star', 'stars')}`;
    return item.Mine
      ? `You gave this ${stars}`
      : `${item.UserName ?? 'A reader'} gave this ${stars}`;
  }
  return item.Mine
    ? 'You added this to your bookshelf'
    : `${item.UserName ?? 'A reader'} added this to their bookshelf`;
}

/** A community card's status + action: the book is always on Cadence, so it is
 * the shelf standing that decides — Open, or Add to bookshelf. */
export function communityCopy(shelf: ShelfStanding): CardCopy {
  if (shelf === 'unshelved') {
    return { kicker: COMMUNITY_KICKER, status: 'Already on Cadence', action: SHELVE };
  }
  return {
    kicker: COMMUNITY_KICKER,
    status: shelf === 'shelved' ? 'On your bookshelf' : 'Already on Cadence',
    action: OPEN,
  };
}

/** "1.2k" / "16k" / "1.1M" — a reader count at a glance. */
export function compactCount(n: number): string {
  if (n < 1000) return String(n);
  const [value, unit] = n < 1_000_000 ? [n / 1000, 'k'] : [n / 1_000_000, 'M'];
  const rounded = value < 10 ? value.toFixed(1).replace(/\.0$/, '') : String(Math.round(value));
  return `${rounded}${unit}`;
}

/** "10h 30m · ★ 4.4 · 16k readers" under the author — the length first (the
 * same "Xh Ym" the Books tab speaks), then only the parts known; null when
 * nothing is. Never part of the status sentence (that is Cadence availability). */
export function bookMeta(
  book: Pick<DiscoverBook, 'Rating' | 'Readers'> & Partial<Pick<DiscoverBook, 'AudioSeconds'>>,
): string | null {
  const parts: string[] = [];
  const length = audioLengthLabel(book.AudioSeconds);
  if (length) parts.push(length);
  // The plugin OMITS a null field rather than sending null, so a missing rating or
  // reader count arrives as undefined — both mean "unknown".
  if (book.Rating != null) parts.push(`★ ${book.Rating.toFixed(1)}`);
  if (book.Readers != null && book.Readers > 0) {
    parts.push(`${compactCount(book.Readers)} ${book.Readers === 1 ? 'reader' : 'readers'}`);
  }
  return parts.length ? parts.join(' · ') : null;
}

/** "m4b · Ines Varga · 11h 20m · 320 MB · 42 seeders" — only the parts known. */
export function editionLabel(e: BookEdition): string {
  const seeders = e.Seeders === 1 ? '1 seeder' : `${e.Seeders} seeders`;
  return [e.Format, e.Narrator ?? 'narrator unknown', e.Length, e.Size, seeders]
    .filter((part): part is string => Boolean(part))
    .join(' · ');
}

/** The toast after a grab: what is coming, by whom, in what format — and, when
 * the server keeps bookshelves, where it will land. */
export function grabToast(
  title: string,
  edition: BookEdition,
  duplicate: boolean,
  shelfKept = false,
): string {
  if (duplicate) return 'Already being added';
  const base = `Adding ${title} to Cadence — ${edition.Narrator ?? 'narrator unknown'}, ${edition.Format}`;
  return shelfKept ? `${base}. It’ll land on your bookshelf when it arrives.` : base;
}

/** The toast after a grab BookGrab refused. */
export function grabFailedToast(title: string, error: string): string {
  return `Couldn’t add ${title} — ${error}`;
}

/** The banner when BookGrab is not ready, or null when it is. */
export function bookGrabBanner(status: BookGrabStatus | undefined): string | null {
  if (!status || status.State === 'Ready') return null;
  const hint = status.Hint ? ` ${status.Hint}` : '';
  return `Book downloads aren’t working right now — ${status.Message}.${hint}`;
}

/** The editions sheet's words. */
export const EDITIONS_COPY = {
  title: (book: string) => `Add ${book} to Cadence`,
  subtitle: 'Editions via BookGrab — pick one and it downloads into the Books library.',
  bestMatch: 'Best match',
  empty: 'No audiobook editions found on MyAnonamouse for this title',
  tryAgain: 'Try again',
  failed: 'Failed',
} as const;
