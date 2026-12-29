/** Open Library, BookGrab and Jellyfin each spell a book their own way (case,
 * accents, subtitles after a colon, stray whitespace), so "is this the same
 * book?" compares one normalised key of title + author — the same idea as the
 * artist-name key, with the subtitle dropped because editions rarely carry it. */

/** Lower-case, accent-free, single-spaced, no subtitle. */
export function normalizeBookTitle(title: string): string {
  return title
    .split(/[:(]/)[0]
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

/** The comparison key for a book: "title|author" (author may be unknown). */
export function bookKey(title: string, author: string | null | undefined): string {
  return `${normalizeBookTitle(title)}|${normalizeBookTitle(author ?? '')}`;
}
