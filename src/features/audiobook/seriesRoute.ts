/** The Books tab URL that opens the By series view scrolled to `name` — what a
 * book page's "Book 2 of …" line pushes. */
export function seriesPath(name: string): string {
  return `/audiobooks?series=${encodeURIComponent(name)}`;
}

/** The series named by a Books tab location's search string, or null. */
export function focusedSeries(search: string): string | null {
  return new URLSearchParams(search).get('series');
}
