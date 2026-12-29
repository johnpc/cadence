import { chapterIndexAt } from '../audiobook/chapterAt';
import type { AudiobookChapter } from '../audiobook/audiobookTypes';

/**
 * Where "the end of this chapter" is, in seconds into the current file: the
 * next chapter marker after the one playing, or the end of the file when the
 * position is in the last chapter / there are no markers (a part of a
 * multi-file book, or a song). NaN while the duration is unknown. Pure.
 */
export function chapterEndSeconds(
  chapters: AudiobookChapter[],
  position: number,
  duration: number,
): number {
  const end = Number.isFinite(duration) && duration > 0 ? duration : Number.NaN;
  const i = chapterIndexAt(chapters, position);
  const next = chapters[i + 1];
  if (next && Number.isFinite(next.start) && next.start > position) {
    return Number.isFinite(end) ? Math.min(next.start, end) : next.start;
  }
  return end;
}
