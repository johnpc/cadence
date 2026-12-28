import { bookProgress } from './bookProgress';
import type { Book } from './groupBooks';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** When a book was finished: the latest `LastPlayedDate` across its parts, as an
 * ISO string (Jellyfin stamps it when a part is marked played), or undefined for
 * a book that is not finished or whose parts carry no date. */
export function finishedDate(book: Book): string | undefined {
  if (!bookProgress(book).completed) return undefined;
  let best: string | undefined;
  let bestT = Number.NEGATIVE_INFINITY;
  for (const part of book.parts) {
    const raw = part.UserData?.LastPlayedDate;
    const t = raw ? Date.parse(raw) : NaN;
    if (!Number.isNaN(t) && t > bestT) {
      bestT = t;
      best = raw;
    }
  }
  return best;
}

/** The finish date as a sortable number (ms), or 0 when unknown. */
export function finishedTime(book: Book): number {
  const iso = finishedDate(book);
  const t = iso ? Date.parse(iso) : NaN;
  return Number.isNaN(t) ? 0 : t;
}

/** The finish instant as a LOCAL calendar date, or null when unknown. Finish
 * dates are the reader's own moments — a book finished at 7 PM in Denver was
 * finished that evening, not (UTC) the next morning — so every rendering and
 * grouping below uses the device's timezone, unlike release dates. */
function finishedLocalDate(book: Book): Date | null {
  const iso = finishedDate(book);
  const t = iso ? Date.parse(iso) : NaN;
  return Number.isNaN(t) ? null : new Date(t);
}

/** `yyyy-mm-dd` of a Date in the device's timezone. */
function localDay(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** "Finished Nov 20, 2026" — the row/header phrase for a finished book; the
 * bare "Finished" when the date is unknown. */
export function finishedLabel(book: Book): string {
  const d = finishedLocalDate(book);
  return d ? `Finished ${MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}` : 'Finished';
}

/** The finish year ("2026") the book files under in the reading log, or '' when
 * its finish date is unknown. */
export function finishedYear(book: Book): string {
  const d = finishedLocalDate(book);
  return d ? String(d.getFullYear()) : '';
}

/** The finish date as the `yyyy-mm-dd` an `<input type="date">` wants, or ''
 * when unknown. */
export function finishedInputValue(book: Book): string {
  const d = finishedLocalDate(book);
  return d ? localDay(d) : '';
}

/** Today as `yyyy-mm-dd` in the USER's timezone — the latest day a finish date
 * may be set to. (UTC-today would refuse "today" to anyone east of UTC until
 * their afternoon.) `now` is injectable for tests. */
export function localToday(now: Date = new Date()): string {
  return localDay(now);
}

/** Turn a picked `yyyy-mm-dd` into the ISO instant sent to Jellyfin: NOON of
 * that day in the USER's timezone, so the date reads back as the same day here
 * (and in any zone within ±11 h). Returns null for anything that isn't a
 * complete, real day, or for a day after `today` — nobody finished a book
 * tomorrow, and the native `max` is advisory only (a typed date gets past it). */
export function finishedInstant(day: string, today: string = localToday()): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  if (!m) return null;
  if (day > today) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12);
  // A rolled-over date (e.g. 2026-13-45) is not the day that was asked for.
  return localDay(d) === day ? d.toISOString() : null;
}
