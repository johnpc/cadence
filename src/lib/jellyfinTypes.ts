/**
 * Hand-modeled Jellyfin API shapes — only the fields Cadence actually consumes.
 * We deliberately do NOT pull the heavy @jellyfin/sdk types; this keeps the
 * client thin and the bundle lean. No `any`.
 */

/** Result of POST /Users/AuthenticateByName. */
export interface AuthResult {
  AccessToken: string;
  User: JellyfinUser;
}

export interface JellyfinUser {
  Id: string;
  Name: string;
  /** The user's permissions (`IsAdministrator`), as Jellyfin returns them on
   * `/Users/Me`. Modelled for completeness; no feature currently gates on it. */
  Policy?: { IsAdministrator?: boolean };
}

/** The session Cadence persists + threads into every request. */
export interface Session {
  token: string;
  userId: string;
  /** True iff this user is a Jellyfin admin. Admins see `CanDelete: true` on
   * EVERY playlist (they can delete anything), so ownership can't be inferred
   * from `CanDelete` for them — only they need the per-playlist share-endpoint
   * probe. For normal users `CanDelete` IS the ownership signal (no probe). */
  isAdmin?: boolean;
}

/** A media item (song, album, artist, playlist) — the subset we render. */
export interface JellyfinItem {
  Id: string;
  Name: string;
  Type: string;
  /** Track's album title (Audio items). */
  Album?: string;
  /** Primary artist names (Audio / MusicAlbum items). */
  Artists?: string[];
  AlbumArtist?: string;
  /** The track's artists as linkable items ({Id, Name}) — for "go to artist". */
  ArtistItems?: { Id: string; Name: string }[];
  /** Id whose Primary image represents this item (falls back to Id). */
  AlbumId?: string;
  /** Run time in .NET ticks (10,000 per ms). */
  RunTimeTicks?: number;
  /** Track number within its album (Audio items). */
  IndexNumber?: number;
  /** Disc number within a multi-disc album (Audio items). */
  ParentIndexNumber?: number;
  /** The item's container folder id — the fallback grouping key for multi-file
   * audiobooks whose parts lack a shared Album tag (see groupBooks). */
  ParentId?: string;
  /** Release year (albums). */
  ProductionYear?: number;
  /** When the item was created on the server (ISO string) — playlist creation
   * date, used for the "Recently added" library sort. */
  DateCreated?: string;
  /** When media was last added to the item (ISO string) — a playlist's last
   * track add, used for the "Recently updated" library sort. */
  DateLastMediaAdded?: string;
  /** Number of child items — e.g. track count for an album; used to classify
   * albums vs EPs vs singles on the artist page. */
  ChildCount?: number;
  /** Genre names (albums/artists). */
  Genres?: string[];
  /** A prose description / bio (artists/albums), when the server has one. */
  Overview?: string;
  /** Per-user state. `PlaybackPositionTicks` is the saved resume position (.NET
   * ticks) — Cadence reports it during playback and, for audiobooks, seeks back
   * to it on load ("continue where you left off"). */
  UserData?: {
    IsFavorite?: boolean;
    PlaybackPositionTicks?: number;
    Played?: boolean;
    /** The user's thumbs-up on the item. Cadence uses it on an audiobook's
     * first part as the "Want to read" shortlist flag (per user, synced). */
    Likes?: boolean | null;
    /** When the user last played the item (ISO string) — used for the audiobook
     * "Recently played" sort. */
    LastPlayedDate?: string;
  };
  /** True when the current user may delete the item — for playlists this holds
   * only for the OWNER, so it's our signal for "this is my playlist" (Jellyfin
   * doesn't expose OwnerUserId on the /Items response). */
  CanDelete?: boolean;
  /** Present on items carrying their own primary image. */
  ImageTags?: { Primary?: string };
  /** The per-entry id of this track WITHIN a playlist (for removal). */
  PlaylistItemId?: string;
}

/** Envelope returned by list endpoints (/Items, /Playlists/{id}/Items, …). */
export interface ItemsResponse {
  Items: JellyfinItem[];
  TotalRecordCount: number;
}

// ── compile-time conformance with the server's own types ─────────────────────
// The interfaces above are hand-kept small on purpose; these checks prove every
// field we model exists on Jellyfin's DTO (src/lib/jellyfinOpenApi.d.ts,
// generated from the OpenAPI spec of the version CI tests against) with a type
// the server's value fits. Jellyfin marks nearly every field optional/nullable,
// so presence is not checked — renames and type changes are. A failure names
// the offending field: "Type '"Foo"' does not satisfy the constraint 'never'".
import type { BaseItemDto, BaseItemDtoQueryResult } from './jellyfinOpenApi';

/** The server's value with null/undefined peeled off at every level. */
type Present<T> = T extends null | undefined
  ? never
  : T extends Array<infer U>
    ? Array<Present<U>>
    : T extends object
      ? { [K in keyof T]-?: Present<T[K]> }
      : T;

/** Keys of `Hand` that `Api` lacks, or whose server type doesn't fit ours. */
type Mismatched<Hand, Api> = {
  [K in keyof Hand]-?: K extends keyof Api
    ? Present<Api[K]> extends NonNullable<Hand[K]>
      ? never
      : K
    : K;
}[keyof Hand];

type AssertNone<T extends never> = T;
export type JellyfinItemConforms = AssertNone<Mismatched<JellyfinItem, BaseItemDto>>;
export type ItemsResponseConforms = AssertNone<Mismatched<ItemsResponse, BaseItemDtoQueryResult>>;
