import { beforeEach, describe, expect, it, vi } from 'vitest';

const request = vi.fn();
vi.mock('../../lib/jellyfinFetch', () => ({
  request: (...args: unknown[]) => request(...args),
}));

import { deleteBookRating, getBookRatings, indexRatings, putBookRating } from './bookRatingsApi';

beforeEach(() => request.mockReset());

describe('bookRatingsApi', () => {
  it('indexes the plugin list by item id', () => {
    expect(
      indexRatings([
        { ItemId: 'a', Rating: 4, RatedAt: '2026-12-28T00:00:00Z' },
        { ItemId: 'b', Rating: 2, RatedAt: '2026-12-27T00:00:00Z' },
      ]),
    ).toEqual({ a: 4, b: 2 });
  });

  it('reads the caller’s ratings (no userId on the wire) and tolerates an empty body', async () => {
    request.mockResolvedValueOnce({ Ratings: [{ ItemId: 'a', Rating: 5, RatedAt: '' }] });
    expect(await getBookRatings()).toEqual({ a: 5 });
    expect(request).toHaveBeenCalledWith('/Cadence/Books/Ratings');
    request.mockResolvedValueOnce({});
    expect(await getBookRatings()).toEqual({});
  });

  it('PUTs the stars and DELETEs a rating against the book’s own path', async () => {
    request.mockResolvedValue(undefined);
    await putBookRating('abc', 4);
    expect(request).toHaveBeenCalledWith('/Cadence/Books/abc/Rating', {
      method: 'PUT',
      body: { Rating: 4 },
    });
    await deleteBookRating('abc');
    expect(request).toHaveBeenCalledWith('/Cadence/Books/abc/Rating', { method: 'DELETE' });
  });
});
