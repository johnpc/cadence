import type { PendingBook } from './bookShelfApi';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "Requested Dec 29 · being added to Cadence" — a pending request's meta line;
 * the year is spelled out only when it is not this year. Pure. */
export function pendingMeta(p: Pick<PendingBook, 'RequestedAt'>, now: Date = new Date()): string {
  const d = new Date(p.RequestedAt);
  if (Number.isNaN(d.getTime())) return 'Requested · being added to Cadence';
  const day = `${MONTHS[d.getMonth()]} ${d.getDate()}`;
  const when = d.getFullYear() === now.getFullYear() ? day : `${day}, ${d.getFullYear()}`;
  return `Requested ${when} · being added to Cadence`;
}

/** The pending section's words. */
export const PENDING_COPY = {
  title: 'Coming to your bookshelf',
  hint: 'Books you asked Cadence to add. Each one lands on your bookshelf the moment it arrives.',
  remove: (title: string) => `Not coming after all: remove ${title} from your requests`,
} as const;
