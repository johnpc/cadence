/** Shapes served by the CadenceConfig plugin's `/Cadence/Discover/*` endpoints
 * (see the shared contract in the plugin repo). Keys are PascalCase — the plugin
 * serialises .NET. The server computes every availability; the client never
 * guesses whether something is on Cadence from a name alone (search results are
 * the one exception — see discoverSearch). */

/** Is this artist/album on Cadence already, not yet, or on its way (Lidarr
 * tracks the artist)? ONE union — never a cluster of booleans. */
export type Availability = 'OnCadence' | 'NotOnCadence' | 'BeingAdded';

export interface DiscoverPlaylist {
  DeezerId: string;
  Title: string;
  Picture: string | null;
  TrackCount: number;
  Creator: string | null;
  /** The caller already follows it (a Deezer subscription exists). */
  Following: boolean;
  /** When Following, the mirrored Jellyfin playlist id. */
  JellyfinPlaylistId: string | null;
}

export interface CoverageTrack {
  Title: string;
  Artist: string;
  Album: string | null;
  /** OnCadence | NotOnCadence only — a single track is never "being added". */
  Availability: Availability;
  /** The Jellyfin item when OnCadence. */
  ItemId: string | null;
}

export interface PlaylistCoverage {
  DeezerId: string;
  Total: number;
  OnCadence: number;
  /** Dedup'd, playlist order, max 50. */
  MissingArtists: string[];
  /** The first 100 tracks in playlist order. */
  Tracks: CoverageTrack[];
}

export interface DiscoverArtist {
  DeezerId: string;
  Name: string;
  Picture: string | null;
  Availability: Availability;
  JellyfinArtistId: string | null;
}

export interface DiscoverAlbum {
  DeezerId: string;
  Title: string;
  Artist: string;
  Cover: string | null;
  /** yyyy-MM-dd */
  ReleaseDate: string | null;
  Availability: Availability;
  JellyfinAlbumId: string | null;
  JellyfinArtistId: string | null;
}

export interface TrendingResponse {
  Artists: DiscoverArtist[];
  Albums: DiscoverAlbum[];
}

export interface NewReleasesResponse {
  Albums: DiscoverAlbum[];
  /** How many favourite artists were scanned — 0 means "like some artists first". */
  FollowedArtists: number;
}
