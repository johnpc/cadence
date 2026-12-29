/**
 * The CadenceConfig plugin's community book scores (`GET /Cadence/Books/Scores`):
 * each audiobook's average reader rating, looked up and cached SERVER-SIDE from
 * Hardcover (when the admin set a token) or Open Library. Aggregate catalogue
 * data, the same for every user — one fetch feeds every row. Wire shapes are
 * the plugin's (PascalCase), hand-modelled here.
 */
import { request } from '../../lib/jellyfinFetch';

/** Where a score came from. Named in the UI — Hardcover's terms require it. */
export type ScoreSource = 'hardcover' | 'openlibrary';

/** One line of the response: a PART item id and the score of its book. */
export interface BookScoreEntry {
  ItemId: string;
  /** Average rating, 0–5. */
  Rating: number;
  /** How many ratings the average rests on. */
  Count: number;
  Source: ScoreSource;
  /** The book's page on the source's site. */
  Url: string;
  /** The series the book belongs to, when the source knows one (read by the
   * Books tab's series view — bookSeriesApi). */
  SeriesName?: string | null;
  /** The book's place in that series (decimals allowed), when known. */
  SeriesPosition?: number | null;
}

export interface BookScoresResponse {
  UpdatedAt: string | null;
  Scores: BookScoreEntry[];
}

export function getBookScores(): Promise<BookScoresResponse> {
  return request<BookScoresResponse>('/Cadence/Books/Scores');
}
