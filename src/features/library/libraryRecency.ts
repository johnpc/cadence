/** Merge the two "recently touched" signals Your Library's default order uses:
 * when an item was last PLAYED and when a playlist was last ADDED TO (which
 * includes the moment it was created). Per id, the later stamp wins — so a
 * playlist you just made or are filling sits at the top of the list, while one
 * you only ever play still ranks by its last play. Pure; both inputs are
 * id → epoch ms maps. */
export function libraryRecency(
  plays: Record<string, number>,
  adds: Record<string, number>,
): Record<string, number> {
  const out: Record<string, number> = { ...plays };
  for (const [id, at] of Object.entries(adds)) {
    if (at > (out[id] ?? 0)) out[id] = at;
  }
  return out;
}
