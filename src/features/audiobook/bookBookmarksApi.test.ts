import { beforeEach, describe, expect, it, vi } from 'vitest';

const request = vi.fn();
vi.mock('../../lib/jellyfinFetch', () => ({
  request: (...args: unknown[]) => request(...args),
}));

import {
  deleteBookBookmark,
  getBookBookmarks,
  patchBookmarkNote,
  postBookBookmark,
} from './bookBookmarksApi';

beforeEach(() => request.mockReset());

describe('bookBookmarksApi', () => {
  it('reads one book’s bookmarks (no userId on the wire) and tolerates an empty body', async () => {
    request.mockResolvedValueOnce({ Bookmarks: [{ Id: 'x', GlobalSeconds: 42 }] });
    expect(await getBookBookmarks('abc')).toEqual([{ Id: 'x', GlobalSeconds: 42 }]);
    expect(request).toHaveBeenCalledWith('/Cadence/Books/abc/Bookmarks');
    request.mockResolvedValueOnce({});
    expect(await getBookBookmarks('abc')).toEqual([]);
  });

  it('POSTs a new bookmark and hands back the stored record', async () => {
    request.mockResolvedValueOnce({ Id: 'srv', GlobalSeconds: 342 });
    const body = { PartId: 'p2', PositionSeconds: 42, GlobalSeconds: 342, Chapter: 'Part 2 of 3' };
    expect(await postBookBookmark('abc', body)).toEqual({ Id: 'srv', GlobalSeconds: 342 });
    expect(request).toHaveBeenCalledWith('/Cadence/Books/abc/Bookmarks', {
      method: 'POST',
      body,
    });
  });

  it('PATCHes the note and DELETEs against the bookmark’s own path, encoding ids', async () => {
    request.mockResolvedValue({ Id: 'x' });
    await patchBookmarkNote('abc', 'x y', 'hello');
    expect(request).toHaveBeenCalledWith('/Cadence/Books/abc/Bookmarks/x%20y', {
      method: 'PATCH',
      body: { Note: 'hello' },
    });
    request.mockResolvedValue(undefined);
    await deleteBookBookmark('abc', 'x');
    expect(request).toHaveBeenCalledWith('/Cadence/Books/abc/Bookmarks/x', { method: 'DELETE' });
  });
});
