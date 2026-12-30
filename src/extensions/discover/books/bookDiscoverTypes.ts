/** Shapes served by the CadenceConfig plugin's `/Cadence/Books/Discover/*`
 * endpoints (shared contract, PascalCase like the music ones). Books are
 * audiobooks only: "on Cadence" means the Jellyfin Books library has it,
 * "being added" means the plugin queued a BookGrab download for it recently. */
import type { Availability } from '../discoverTypes';

/** Where the catalogue entry came from: Hardcover when the server has a token,
 * Open Library otherwise. Named on every trending card. */
export type BookSource = 'Hardcover' | 'OpenLibrary';

export interface DiscoverBook {
  Source: BookSource;
  /** "hc:<id>" or "ol:<workKey>" — the detail route uses it verbatim. */
  Key: string;
  Title: string;
  Author: string | null;
  /** Cover image URL, medium size. */
  Cover: string | null;
  /** First publication year. */
  Year: number | null;
  /** yyyy-MM-dd when the source knows the day (Hardcover), for "New release · Dec 12". */
  ReleaseDate?: string | null;
  /** The audiobook's length in seconds (Hardcover audio_seconds); null or absent
   * when unknown. */
  AudioSeconds?: number | null;
  /** Hardcover readers (users_count). */
  Readers: number | null;
  /** 0–5 (shown with one decimal). */
  Rating: number | null;
  RatingsCount: number | null;
  /** false = no audiobook edition exists (nothing to grab); null = unknown. */
  HasAudiobook: boolean | null;
  /** Up to three genre names. */
  Genres: string[];
  /** The book's Hardcover page, when known. */
  Url: string | null;
  Availability: Availability;
  /** The AudioBook item when OnCadence. */
  JellyfinItemId: string | null;
}

/** What kind of thing a reader on this server did with a book. */
export type CommunityKind = 'Finished' | 'Reading' | 'Rated' | 'Shelved';

/** One "From the community" item: a library book plus what readers did with
 * it. Finished/Reading aggregate readers (`Readers`); Rated/Shelved name the
 * one reader (`UserName`). `Mine` = the caller is that reader / among them. */
export interface CommunityItem {
  Kind: CommunityKind;
  /** The library book (its first part) — always on Cadence. */
  ItemId: string;
  Title: string;
  Author: string | null;
  Readers: number;
  UserName: string | null;
  Rating: number | null;
  At: string;
  Mine: boolean;
}

export interface CommunityResponse {
  Items: CommunityItem[];
}

/** A book's own page adds its description (a cold deep link hydrates from it). */
export interface DiscoverBookDetail extends DiscoverBook {
  Description: string | null;
}

export interface BooksResponse {
  Books: DiscoverBook[];
}

export interface BookNewReleasesResponse extends BooksResponse {
  /** How many library authors were scanned — 0 means "add a few audiobooks first". */
  Authors: number;
}

/** One audiobook edition BookGrab can fetch (a MyAnonamouse result). */
export interface BookEdition {
  Id: string;
  Title: string;
  Author: string;
  Narrator: string | null;
  /** "m4b", "mp3", … */
  Format: string;
  Length: string | null;
  Size: string | null;
  Seeders: number;
  TorrentLink: string;
}

export interface EditionsResponse {
  Editions: BookEdition[];
  /** BookGrab's problem in a human sentence (shown verbatim). Absent (.NET drops
   * nulls) or null when there is none. */
  Error?: string | null;
}

export interface GrabRequest {
  TorrentLink: string;
  Title: string;
  Author: string;
}

export interface GrabResponse {
  /** BookGrab already had this download. */
  Duplicate: boolean;
  Message: string;
}

/** What a failed grab says — the plugin's 502 body, passed through (Hint is
 * absent when there is none). */
export interface GrabFailure {
  Error: string;
  Code: string;
  Hint?: string | null;
}

/** Whether BookGrab can take downloads right now — ONE state, computed by the
 * plugin from BookGrab's own health endpoint. */
export type BookGrabState =
  'Ready' | 'Unreachable' | 'NotConfigured' | 'SessionProblem' | 'TransmissionProblem';

export interface BookGrabStatus {
  State: BookGrabState;
  Message: string;
  /** Absent when BookGrab has nothing to suggest. */
  Hint?: string | null;
}
