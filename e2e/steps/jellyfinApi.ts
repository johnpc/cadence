/**
 * Minimal Jellyfin REST helper for e2e setup/teardown — lets a scenario create
 * fixtures (e.g. a second user's public playlist) directly against the server,
 * instead of driving fragile UI. Uses the SAME server URL the app build points
 * at (VITE_JELLYFIN_URL). Kept out of the app bundle (e2e-only).
 */
const BASE = (process.env.VITE_JELLYFIN_URL ?? '').replace(/\/+$/, '');

// A DISTINCT fixture DeviceId per acceptance area. Jellyfin evicts prior sessions
// that share a (user, DeviceId), so when several areas set up fixtures as the
// SAME cadence-test user CONCURRENTLY with a shared DeviceId, whichever logged in
// first has its token invalidated → 401 on the next fixture call (even a GET).
// Scoping the DeviceId per area (E2E_DEVICE_ID, set per matrix job in ci.yml)
// keeps each area's fixture session independent. Falls back to a unique-ish id
// locally so parallel local runs don't collide either.
const API_DEVICE_ID = `cadence-e2e-api-${process.env.E2E_DEVICE_ID ?? 'local'}`;

function authHeader(token?: string): string {
  const core = `MediaBrowser Client="cadence-e2e", Device="e2e", DeviceId="${API_DEVICE_ID}", Version="1"`;
  return token ? `${core}, Token="${token}"` : core;
}

async function api<T>(
  path: string,
  opts: { method?: string; token?: string; body?: unknown } = {},
): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    method: opts.method ?? 'GET',
    headers: {
      // Jellyfin 12 removed X-Emby-Authorization (400 when it's the only auth
      // header); the full MediaBrowser header must ride in `Authorization`.
      // Mirror the app's jellyfinFetch: send both, same value.
      Authorization: authHeader(opts.token),
      'X-Emby-Authorization': authHeader(opts.token),
      ...(opts.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    },
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });
  if (!res.ok) throw new Error(`Jellyfin ${opts.method ?? 'GET'} ${path} → ${res.status}`);
  const text = await res.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

export interface Session {
  token: string;
  userId: string;
}

/** Authenticate a user by name/password → {token, userId}. */
export async function login(username: string, password: string): Promise<Session> {
  const r = await api<{ AccessToken: string; User: { Id: string } }>('/Users/AuthenticateByName', {
    method: 'POST',
    body: { Username: username, Pw: password },
  });
  return { token: r.AccessToken, userId: r.User.Id };
}

/** Revoke a session's token server-side so it doesn't linger. Best-effort —
 * teardown must never fail a scenario, and a token may already be gone. */
export async function logout(token: string): Promise<void> {
  await api('/Sessions/Logout', { method: 'POST', token }).catch(() => undefined);
}

/** Create a playlist owned by `s`, public or private, and return its id. */
export async function createPlaylist(
  s: Session,
  name: string,
  isPublic: boolean,
  ids: string[] = [],
): Promise<string> {
  const r = await api<{ Id: string }>('/Playlists', {
    method: 'POST',
    token: s.token,
    body: { Name: name, UserId: s.userId, MediaType: 'Audio', IsPublic: isPublic, Ids: ids },
  });
  return r.Id;
}

/** A handful of real audio track ids from the library (for seeding fixtures). */
export async function someTrackIds(s: Session, limit: number): Promise<string[]> {
  const r = await api<{ Items: { Id: string }[] }>(
    `/Items?IncludeItemTypes=Audio&Recursive=true&Limit=${limit}&userId=${s.userId}`,
    { token: s.token },
  );
  return r.Items.map((t) => t.Id);
}

/** Create a small owned playlist seeded with `count` real tracks; returns its
 * id. A tiny fixture so "download the whole playlist" completes fast + fully. */
export async function createSmallPlaylist(
  s: Session,
  name: string,
  count: number,
): Promise<string> {
  const ids = await someTrackIds(s, count);
  const r = await api<{ Id: string }>('/Playlists', {
    method: 'POST',
    token: s.token,
    body: { Name: name, UserId: s.userId, MediaType: 'Audio', IsPublic: false, Ids: ids },
  });
  return r.Id;
}

/** Flip a playlist public/private (owner session). */
export async function setPlaylistPublic(s: Session, id: string, isPublic: boolean): Promise<void> {
  await api(`/Playlists/${id}`, { method: 'POST', token: s.token, body: { IsPublic: isPublic } });
}

/** Delete a playlist (owner session) — teardown. */
export async function deletePlaylist(s: Session, id: string): Promise<void> {
  await api(`/Items/${id}`, { method: 'DELETE', token: s.token });
}

/** Delete ALL of the user's playlists with the given exact name — sweeps stale
 * fixtures a crashed run may have orphaned. Best-effort per item. */
export async function deletePlaylistsByName(s: Session, name: string): Promise<void> {
  const r = await api<{ Items: { Id: string; Name: string }[] }>(
    `/Items?IncludeItemTypes=Playlist&Recursive=true&userId=${s.userId}`,
    { token: s.token },
  );
  const mine = r.Items.filter((p) => p.Name === name);
  await Promise.all(mine.map((p) => deletePlaylist(s, p.Id).catch(() => undefined)));
}

/** The user's saved resume position (seconds) for an item, read live. */
export async function savedPositionSeconds(s: Session, itemId: string): Promise<number> {
  const r = await api<{ UserData?: { PlaybackPositionTicks?: number } }>(
    `/Users/${s.userId}/Items/${itemId}`,
    { token: s.token },
  );
  return (r.UserData?.PlaybackPositionTicks ?? 0) / 10_000_000;
}

/** The id of the fixture album named exactly `name`. */
export async function albumIdByName(s: Session, name: string): Promise<string> {
  const q = new URLSearchParams({
    IncludeItemTypes: 'MusicAlbum',
    Recursive: 'true',
    SearchTerm: name,
    userId: s.userId,
  });
  const r = await api<{ Items: { Id: string; Name: string }[] }>(`/Items?${q}`, { token: s.token });
  const album = r.Items.find((i) => i.Name === name);
  if (!album) throw new Error(`fixture album "${name}" not found`);
  return album.Id;
}

/** Names of the tracks in album `albumId` the user has liked. */
export async function likedTrackNames(s: Session, albumId: string): Promise<string[]> {
  const q = new URLSearchParams({
    ParentId: albumId,
    IncludeItemTypes: 'Audio',
    Recursive: 'true',
    Filters: 'IsFavorite',
    userId: s.userId,
  });
  const r = await api<{ Items: { Name: string }[] }>(`/Items?${q}`, { token: s.token });
  return r.Items.map((i) => i.Name);
}

/** The names of album `albumId`'s tracks the user has played (play count > 0). */
export async function playedTrackNames(s: Session, albumId: string): Promise<string[]> {
  const q = new URLSearchParams({
    ParentId: albumId,
    IncludeItemTypes: 'Audio',
    Recursive: 'true',
    Filters: 'IsPlayed',
    userId: s.userId,
  });
  const r = await api<{ Items: { Name: string }[] }>(`/Items?${q}`, { token: s.token });
  return r.Items.map((i) => i.Name);
}

/** Forget every play of album `albumId`'s tracks (scenario teardown). */
export async function unplayAlbumTracks(s: Session, albumId: string): Promise<void> {
  const q = new URLSearchParams({
    ParentId: albumId,
    IncludeItemTypes: 'Audio',
    Recursive: 'true',
    Filters: 'IsPlayed',
    userId: s.userId,
  });
  const r = await api<{ Items: { Id: string }[] }>(`/Items?${q}`, { token: s.token });
  for (const i of r.Items)
    await api(`/UserPlayedItems/${i.Id}?userId=${s.userId}`, { method: 'DELETE', token: s.token });
}

/** Un-like every track in album `albumId` (scenario teardown). */
export async function unlikeAlbumTracks(s: Session, albumId: string): Promise<void> {
  const q = new URLSearchParams({
    ParentId: albumId,
    IncludeItemTypes: 'Audio',
    Recursive: 'true',
    Filters: 'IsFavorite',
    userId: s.userId,
  });
  const r = await api<{ Items: { Id: string }[] }>(`/Items?${q}`, { token: s.token });
  for (const i of r.Items)
    await api(`/Users/${s.userId}/FavoriteItems/${i.Id}`, { method: 'DELETE', token: s.token });
}

/** The parts of a fixture audiobook (by its Album/book title), in play order,
 * with their durations in seconds — what a fake Storyteller bridge needs to
 * line its timeline up with the real audio. */
export async function audiobookParts(
  s: Session,
  bookTitle: string,
): Promise<{ ItemId: string; Duration: number }[]> {
  const params = new URLSearchParams({
    IncludeItemTypes: 'AudioBook',
    Recursive: 'true',
    Fields: 'RunTimeTicks,Album,IndexNumber',
    userId: s.userId,
  });
  const r = await api<{
    Items: {
      Id: string;
      Album?: string;
      Name: string;
      IndexNumber?: number;
      RunTimeTicks?: number;
    }[];
  }>(`/Items?${params.toString()}`, { token: s.token });
  return r.Items.filter((i) => (i.Album ?? i.Name) === bookTitle)
    .sort((a, b) => (a.IndexNumber ?? 0) - (b.IndexNumber ?? 0))
    .map((i) => ({ ItemId: i.Id, Duration: (i.RunTimeTicks ?? 0) / 10_000_000 }));
}

/** The book-page id of the fixture audiobook titled `title`: the first part (by
 * part number) of that book, which is how the app groups a multi-part book. */
export async function bookGroupId(s: Session, title: string): Promise<string> {
  const q = new URLSearchParams({
    IncludeItemTypes: 'AudioBook',
    Recursive: 'true',
    SearchTerm: title,
    Fields: 'Album',
  });
  const r = await api<{
    Items: { Id: string; Name: string; Album?: string; IndexNumber?: number }[];
  }>(`/Users/${s.userId}/Items?${q.toString()}`, { token: s.token });
  const parts = r.Items.filter((i) => (i.Album ?? i.Name) === title).sort(
    (a, b) => (a.IndexNumber ?? 0) - (b.IndexNumber ?? 0),
  );
  if (!parts[0]) throw new Error(`fixture audiobook "${title}" not found`);
  return parts[0].Id;
}

/** The ids of a fixture audiobook's parts, in play order. */
async function bookPartIds(s: Session, title: string): Promise<string[]> {
  const parts = await audiobookParts(s, title);
  if (parts.length === 0) throw new Error(`fixture audiobook "${title}" not found`);
  return parts.map((p) => p.ItemId);
}

/** Mark every part of a fixture book played (finished) or not — the same
 * user-scoped route the app uses. Scenario setup/teardown. */
export async function setBookPlayed(s: Session, title: string, played: boolean): Promise<void> {
  for (const id of await bookPartIds(s, title)) {
    await api(`/UserPlayedItems/${id}?userId=${s.userId}`, {
      method: played ? 'POST' : 'DELETE',
      token: s.token,
    });
  }
}

/** Each part's live played flag for a fixture book (what the server really holds). */
export async function bookPlayedFlags(s: Session, title: string): Promise<boolean[]> {
  const flags: boolean[] = [];
  for (const id of await bookPartIds(s, title)) {
    const r = await api<{ UserData?: { Played?: boolean } }>(`/Users/${s.userId}/Items/${id}`, {
      token: s.token,
    });
    flags.push(r.UserData?.Played === true);
  }
  return flags;
}

/** Seconds saved across all parts of a fixture book. */
export async function bookSavedSeconds(s: Session, title: string): Promise<number> {
  let total = 0;
  for (const id of await bookPartIds(s, title)) total += await savedPositionSeconds(s, id);
  return total;
}

/** Put a fixture book on / take it off the user's Want to read shortlist (the
 * favorite flag on its first part). Scenario setup/teardown. */
export async function setBookWanted(s: Session, title: string, wanted: boolean): Promise<void> {
  const [first] = await bookPartIds(s, title);
  await api(`/UserFavoriteItems/${first}?userId=${s.userId}`, {
    method: wanted ? 'POST' : 'DELETE',
    token: s.token,
  });
}

/** `yyyy-mm-dd` of an instant in this machine's timezone (the browser's too). */
function localDay(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Mark every part of a fixture book played ON a given day (`yyyy-mm-dd`, pinned
 * to local noon like the app does) — Jellyfin keeps it as each part's
 * LastPlayedDate, which the reading log reads as the finish date. */
export async function setBookFinishedOn(s: Session, title: string, day: string): Promise<void> {
  const [y, m, d] = day.split('-').map(Number);
  const datePlayed = encodeURIComponent(new Date(y, m - 1, d, 12).toISOString());
  for (const id of await bookPartIds(s, title)) {
    await api(`/UserPlayedItems/${id}?userId=${s.userId}&datePlayed=${datePlayed}`, {
      method: 'POST',
      token: s.token,
    });
  }
}

/** Each part's live finish day (`yyyy-mm-dd`, local, '' when unset) for a fixture
 * book — what the server really holds after a date change. */
export async function bookFinishedDays(s: Session, title: string): Promise<string[]> {
  const days: string[] = [];
  for (const id of await bookPartIds(s, title)) {
    const r = await api<{ UserData?: { Played?: boolean; LastPlayedDate?: string } }>(
      `/Users/${s.userId}/Items/${id}`,
      { token: s.token },
    );
    const d = r.UserData?.Played ? r.UserData.LastPlayedDate : undefined;
    days.push(d ? localDay(new Date(d)) : '');
  }
  return days;
}

/** Wipe the user's listening state on EVERY fixture audiobook — unplayed, no
 * saved position, not a favorite — so a scenario about a brand-new reader
 * starts from real server state, never an assumption. */
export async function resetAllBooks(s: Session): Promise<void> {
  const params = new URLSearchParams({
    IncludeItemTypes: 'AudioBook',
    Recursive: 'true',
    userId: s.userId,
    Fields: 'Album',
  });
  const r = await api<{ Items: { Id: string }[] }>(`/Items?${params.toString()}`, {
    token: s.token,
  });
  for (const item of r.Items) {
    await api(`/UserItems/${item.Id}/UserData?userId=${s.userId}`, {
      method: 'POST',
      token: s.token,
      body: { Played: false, PlaybackPositionTicks: 0, IsFavorite: false },
    });
  }
}

/** Leave a fixture book part-way through — a saved position on its first part,
 * no part played — so Continue listening / Continue reading list it. */
export async function setBookPosition(s: Session, title: string, fraction: number): Promise<void> {
  const parts = await audiobookParts(s, title);
  if (parts.length === 0) throw new Error(`fixture audiobook "${title}" not found`);
  const [first, ...rest] = parts;
  await api(`/UserItems/${first.ItemId}/UserData?userId=${s.userId}`, {
    method: 'POST',
    token: s.token,
    body: {
      Played: false,
      PlaybackPositionTicks: Math.round(first.Duration * fraction * 10_000_000),
      LastPlayedDate: new Date().toISOString(),
    },
  });
  for (const p of rest) {
    await api(`/UserItems/${p.ItemId}/UserData?userId=${s.userId}`, {
      method: 'POST',
      token: s.token,
      body: { Played: false, PlaybackPositionTicks: 0 },
    });
  }
}
