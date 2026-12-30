import { orderPlaylistsForPicker } from './playlistPickerOrder';
import type { JellyfinItem } from '../../lib/jellyfinTypes';

/** The rows the Add-to-playlist picker shows for a filter query: favourites
 * first, then recently added-to, then the rest (orderPlaylistsForPicker),
 * narrowed to names containing the query (case-insensitive). An empty query
 * keeps every playlist. Pure so the ordering + filtering is unit-testable. */
export function pickerPlaylists(
  playlists: JellyfinItem[],
  recentAdds: Record<string, number>,
  query: string,
): JellyfinItem[] {
  const q = query.trim().toLowerCase();
  const ordered = orderPlaylistsForPicker(playlists, recentAdds);
  if (!q) return ordered;
  return ordered.filter((p) => (p.Name ?? '').toLowerCase().includes(q));
}

/** When a typed name matches no playlist, the "New playlist" row offers to
 * create one with that exact name — Spotify's "Create “…”". Returns the name
 * to create with, or null to open the plain name prompt. */
export function createSuggestion(query: string, matches: JellyfinItem[]): string | null {
  const name = query.trim();
  return name && matches.length === 0 ? name : null;
}

/** "12 songs" / "1 song" for a picker row; nothing when the count is unknown. */
export function songCountLabel(count: number | undefined): string {
  if (count === undefined) return '';
  return count === 1 ? '1 song' : `${count} songs`;
}
