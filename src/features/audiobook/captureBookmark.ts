import type { JellyfinItem } from '../../lib/jellyfinTypes';
import type { NewBookmark } from './bookBookmarksApi';
import type { BookPosition } from './bookPosition';

/**
 * What to store for "bookmark this moment": the part that is playing and the
 * position inside it, the position in the whole book (from the book model, so a
 * bookmark in part 3 sorts after one in part 1), and the chapter/part label the
 * player is showing. Pure — the button feeds it the live player values.
 */
export function captureBookmark(
  current: JellyfinItem,
  model: BookPosition,
  positionSeconds: number,
): NewBookmark {
  return {
    PartId: current.Id,
    PositionSeconds: Math.max(0, positionSeconds),
    GlobalSeconds: Math.max(0, model.book.position),
    Chapter: model.chapter?.title ?? null,
  };
}
