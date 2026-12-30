/** Client for the plugin's `/Cadence/Books/Discover/*` endpoints: trending,
 * popular and new books from Hardcover (Open Library when the server has no
 * Hardcover token), each decorated with its Cadence status, a book's
 * own page, the editions BookGrab can fetch for a title, the grab itself and
 * BookGrab's health. Same shape as discoverApi: the user's auth header against
 * Jellyfin, a thrown error means the server itself failed (LoadState → Retry).
 * A failed grab is the one richer error: the plugin's 502 body says what went
 * wrong in the user's words, so `GrabError` carries it to the sheet and toast. */
import { apiUrl, authHeaders } from '../../../lib/jellyfinConfig';
import { getSession } from '../../../lib/sessionStore';
import type {
  BookGrabStatus,
  BookNewReleasesResponse,
  BooksResponse,
  DiscoverBookDetail,
  EditionsResponse,
  GrabFailure,
  GrabRequest,
  GrabResponse,
  CommunityResponse,
} from './bookDiscoverTypes';

const BASE = '/Cadence/Books/Discover';

function session() {
  const s = getSession();
  if (!s) throw new Error('Sign in to discover books.');
  return s;
}

async function booksGet<T>(path: string): Promise<T> {
  const res = await fetch(apiUrl(`${BASE}${path}`), { headers: authHeaders(session().token) });
  if (!res.ok) throw new Error(`books discover ${path} failed: ${res.status}`);
  return (await res.json()) as T;
}

/** Like booksGet, but a 404 is an answer ("no such thing"), not a failure. */
async function booksFind<T>(path: string): Promise<T | null> {
  const res = await fetch(apiUrl(`${BASE}${path}`), { headers: authHeaders(session().token) });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`books discover ${path} failed: ${res.status}`);
  return (await res.json()) as T;
}

/** A grab BookGrab refused or could not do, in the plugin's words. */
export class GrabError extends Error {
  constructor(public readonly failure: GrabFailure) {
    super(failure.Error);
    this.name = 'GrabError';
  }
}

/** Pure: the failure a non-OK grab reply describes (an unparseable body still
 * yields a sentence, so the user never sees a bare status code). */
export function grabFailureFrom(status: number, body: unknown): GrabFailure {
  const b = body as Partial<GrabFailure> | null;
  if (b && typeof b.Error === 'string') {
    return { Error: b.Error, Code: b.Code ?? 'UNKNOWN', Hint: b.Hint ?? null };
  }
  return { Error: `BookGrab didn’t answer (${status})`, Code: 'UNREACHABLE', Hint: null };
}

/** What readers on this Cadence finished, are reading, rated and shelved. */
export function getCommunityBooks(): Promise<CommunityResponse> {
  return booksGet<CommunityResponse>('/Community');
}

/** This week's trending books on Open Library. */
export function getTrendingBooks(): Promise<BooksResponse> {
  return booksGet<BooksResponse>('/Trending');
}

/** Books matching `q` on Open Library (empty for a blank query). */
export function searchBooks(q: string): Promise<BooksResponse> {
  return booksGet<BooksResponse>(`/Search?q=${encodeURIComponent(q.trim())}`);
}

/** Popular books released in the last two months (Hardcover; empty on Open Library). */
export function getPopularNewBooks(): Promise<BooksResponse> {
  return booksGet<BooksResponse>('/PopularNew');
}

/** Recent books from the authors already on Cadence. */
export function getBookNewReleases(): Promise<BookNewReleasesResponse> {
  return booksGet<BookNewReleasesResponse>('/NewReleases');
}

/** One book with its description, by catalogue key ("hc:…" / "ol:…"); null
 * when the catalogue doesn't know it (404). */
export function getDiscoverBook(key: string): Promise<DiscoverBookDetail | null> {
  return booksFind<DiscoverBookDetail>(`/Book/${encodeURIComponent(key)}`);
}

/** The audiobook editions BookGrab can fetch for a title (+ author). */
export function getEditions(title: string, author: string | null): Promise<EditionsResponse> {
  const params = new URLSearchParams({ title, author: author ?? '' });
  return booksGet<EditionsResponse>(`/Editions?${params.toString()}`);
}

/** Is BookGrab ready to take downloads? */
export function getBookGrabStatus(): Promise<BookGrabStatus> {
  return booksGet<BookGrabStatus>('/Status');
}

/** Ask BookGrab to download an edition. Throws `GrabError` on any failure. */
export async function grabBook(body: GrabRequest): Promise<GrabResponse> {
  const res = await fetch(apiUrl(`${BASE}/Grab`), {
    method: 'POST',
    headers: { ...authHeaders(session().token), 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const parsed: unknown = await res.json().catch(() => null);
    throw new GrabError(grabFailureFrom(res.status, parsed));
  }
  return (await res.json()) as GrabResponse;
}
