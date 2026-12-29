import { bookSlug } from './bookPath';
import type { Book } from './groupBooks';

/**
 * Reading a book ref back from the URL (`/audiobook/<ref>`) — the counterpart
 * of bookPath.ts, kept apart so the resolver rides in the lazy book page chunk
 * and not in the entry bundle.
 */

/** How a book ref from the URL is read — one explicit shape, never a guess
 * spread across nullable fields. */
export type BookRef =
  | { kind: 'id'; id: string }
  | { kind: 'slug-id8'; slug: string; id8: string }
  | { kind: 'slug'; slug: string };

const FULL_ID = /^[0-9a-f]{32}$/i;
const SLUG_ID8 = /^(.+)-([0-9a-f]{8})$/i;

/** Classify a ref: a full id, a slug with an 8-hex suffix, or a bare slug. */
export function parseBookRef(ref: string): BookRef {
  const r = ref.trim();
  if (FULL_ID.test(r)) return { kind: 'id', id: r.toLowerCase() };
  const m = SLUG_ID8.exec(r);
  if (m) return { kind: 'slug-id8', slug: m[1].toLowerCase(), id8: m[2].toLowerCase() };
  return { kind: 'slug', slug: bookSlug(r) };
}

const norm = (id: string) => id.replace(/-/g, '').toLowerCase();
const ids = (b: Book) => [b.id, ...b.parts.map((p) => p.Id)].map(norm);
/** The first book whose slug equals `slug`. The library arrives sorted by
 * SortName (getAudiobooks), so "first" is the SortName tie-break. */
function bySlug(slug: string, books: Book[]): Book | null {
  return books.find((b) => bookSlug(b.title) === slug) ?? null;
}

/**
 * Resolve a URL ref to a book in the user's library. A full id matches the book
 * or any of its parts (old links, and links shared from a later part). A
 * slug-id8 resolves by id prefix — unique wins; ambiguous or absent falls back
 * to the slug. A bare slug matches the title exactly. Null → "Book not found".
 */
export function resolveBookRef(ref: string, books: Book[]): Book | null {
  // Any exact id (book or part) wins outright, whatever its shape.
  const exact = norm(ref.trim());
  const direct = books.find((b) => ids(b).includes(exact));
  if (direct) return direct;
  const parsed = parseBookRef(ref);
  if (parsed.kind === 'id') return books.find((b) => ids(b).includes(parsed.id)) ?? null;
  if (parsed.kind === 'slug') return bySlug(parsed.slug, books);
  const hits = books.filter((b) => ids(b).some((id) => id.startsWith(parsed.id8)));
  if (hits.length === 1) return hits[0];
  return bySlug(parsed.slug, hits.length > 1 ? hits : books);
}
