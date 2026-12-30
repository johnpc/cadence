/** The Discover copy matrix — every card's kicker (where it comes from), status
 * sentence (where it stands with Cadence) and single action, as pure functions
 * so the words are tested once and rendered everywhere. Vocabulary is fixed by
 * the contract: "Cadence" is the catalogue, "Your Library" is what you saved,
 * "Deezer" is always named as the source, "Follow" keeps a playlist in sync,
 * "Add to Cadence" requests via Lidarr. */
import type {
  Availability,
  DiscoverAlbum,
  DiscoverPlaylist,
  PlaylistCoverage,
} from './discoverTypes';

/** What the card's one button does. `null` = no button (a badge instead). */
export type CardActionKind = 'open' | 'play' | 'add' | 'look' | 'follow' | 'shelve';

export interface CardAction {
  kind: CardActionKind;
  label: string;
}

export interface CardCopy {
  kicker: string;
  status: string;
  action: CardAction | null;
}

const TRENDING = 'Trending on Deezer';

const OPEN: CardAction = { kind: 'open', label: 'Open' };
const PLAY: CardAction = { kind: 'play', label: 'Play' };
const ADD: CardAction = { kind: 'add', label: 'Add to Cadence' };
const LOOK: CardAction = { kind: 'look', label: 'Look for it now' };
const FOLLOW: CardAction = { kind: 'follow', label: 'Follow' };
const FOLLOW_SYNC: CardAction = { kind: 'follow', label: 'Follow and sync' };

/** An artist card: trending shelf or a search result. */
export function artistCopy(context: 'trending' | 'search', availability: Availability): CardCopy {
  const kicker = context === 'trending' ? TRENDING : 'Artist';
  if (availability === 'OnCadence') return { kicker, status: 'Already on Cadence', action: OPEN };
  if (availability === 'BeingAdded') {
    return { kicker, status: 'Being added to Cadence', action: null };
  }
  return { kicker, status: 'Not on Cadence yet', action: ADD };
}

/** "Dec 12" for a yyyy-MM-dd release date, in the user's language. Parsed as UTC
 * noon so no timezone can slide it a day. */
export function releaseDateLabel(date: string | null, locale?: string): string | null {
  if (!date) return null;
  const parsed = new Date(`${date}T12:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return null;
  return new Intl.DateTimeFormat(locale, {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(parsed);
}

/** An album card: a new release from an artist you like, or a trending album. */
export function albumCopy(
  context: 'new' | 'trending',
  album: Pick<DiscoverAlbum, 'Artist' | 'ReleaseDate' | 'Availability'>,
  locale?: string,
): CardCopy {
  const date = releaseDateLabel(album.ReleaseDate, locale);
  const kicker = context === 'trending' ? TRENDING : date ? `New release · ${date}` : 'New release';
  if (album.Availability === 'OnCadence') {
    return { kicker, status: 'Already on Cadence', action: PLAY };
  }
  if (album.Availability === 'BeingAdded') {
    return {
      kicker,
      status: `${album.Artist} is tracked on Cadence — this album is on its way`,
      action: LOOK,
    };
  }
  return {
    kicker,
    status: `Not on Cadence yet — adding it adds all of ${album.Artist}`,
    action: ADD,
  };
}

/** "N songs" / "1 song". */
export function songCount(n: number): string {
  return n === 1 ? '1 song' : `${n} songs`;
}

/** A playlist card. `coverage` is undefined until its lazy fetch lands; a
 * followed playlist is "In Your Library" whatever its coverage. */
export function playlistCopy(
  playlist: Pick<DiscoverPlaylist, 'TrackCount' | 'Following'>,
  coverage: Pick<PlaylistCoverage, 'Total' | 'OnCadence'> | undefined,
): CardCopy {
  if (playlist.Following) {
    return { kicker: 'In Your Library', status: 'Kept in sync with Deezer', action: OPEN };
  }
  const kicker = `Deezer playlist · ${songCount(playlist.TrackCount)}`;
  if (!coverage) return { kicker, status: 'Checking what’s on Cadence…', action: FOLLOW };
  const { Total, OnCadence } = coverage;
  if (Total > 0 && OnCadence >= Total) {
    return { kicker, status: `All ${songCount(Total)} are on Cadence now`, action: FOLLOW };
  }
  if (OnCadence > 0) {
    return {
      kicker,
      status: `${OnCadence} of ${songCount(Total)} on Cadence now · the rest sync in over time`,
      action: FOLLOW_SYNC,
    };
  }
  return {
    kicker,
    status: 'Nothing on Cadence yet · songs sync in over time after you follow',
    action: FOLLOW_SYNC,
  };
}

/** What the playlist page's body shows under the hero. Coverage drives the four
 * LoadState outcomes — except when the server said the playlist itself does not
 * exist, which is "not found" whatever the coverage fetch did. */
export function playlistBodyState(
  notFound: boolean,
  coverage: { isLoading: boolean; isError: boolean; tracks: number },
): {
  isLoading: boolean;
  isError: boolean;
  isEmpty: boolean;
  emptyTitle: string;
  emptyMessage: string;
} {
  if (notFound) {
    return {
      isLoading: false,
      isError: false,
      isEmpty: true,
      emptyTitle: 'Playlist not found',
      emptyMessage: 'Deezer has no public playlist at this address.',
    };
  }
  return {
    isLoading: coverage.isLoading,
    isError: coverage.isError,
    isEmpty: coverage.tracks === 0,
    emptyTitle: 'No songs to show',
    emptyMessage: 'Deezer didn’t return this playlist’s songs.',
  };
}

/** The per-track mark on the playlist page. */
export function trackMark(availability: Availability): string {
  return availability === 'OnCadence' ? 'On Cadence' : 'Syncs in later';
}
