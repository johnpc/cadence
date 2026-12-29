/** The comparison key for an artist name — lower-cased, accents stripped,
 * whitespace collapsed — so Deezer, Lidarr and Jellyfin spellings of the same
 * artist compare equal (the rule the CadenceConfig plugin applies server-side). */
export function artistNameKey(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}
