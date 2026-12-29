import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../lib/jellyfinFetch', () => ({ request: vi.fn() }));

import { request } from '../../lib/jellyfinFetch';
import {
  addManyToShelf,
  addToShelf,
  getShelf,
  indexShelf,
  removeFromShelf,
  removePendingRequest,
} from './bookShelfApi';

const req = vi.mocked(request);

beforeEach(() => {
  req.mockReset();
});

describe('bookShelfApi', () => {
  it('indexes the plugin list by book id', () => {
    expect(
      indexShelf([
        { ItemId: 'a', AddedAt: '2026-12-29T12:00:00Z' },
        { ItemId: 'b', AddedAt: '2026-12-28T12:00:00Z' },
      ]),
    ).toEqual({ a: '2026-12-29T12:00:00Z', b: '2026-12-28T12:00:00Z' });
  });

  it('reads the shelf and the pending requests, tolerating an empty body', async () => {
    const pending = [{ Title: 'Salt Road', Author: 'M', RequestedAt: 't' }];
    req.mockResolvedValueOnce({ Books: [{ ItemId: 'a', AddedAt: 't' }], Pending: pending });
    expect(await getShelf()).toEqual({ shelf: { a: 't' }, pending });
    expect(req).toHaveBeenCalledWith('/Cadence/Books/Shelf');
    req.mockResolvedValueOnce({});
    expect(await getShelf()).toEqual({ shelf: {}, pending: [] });
  });

  it('withdraws a request by title and author', async () => {
    req.mockResolvedValue(undefined);
    await removePendingRequest('Salt Road', 'Mira C');
    expect(req).toHaveBeenCalledWith('/Cadence/Books/Shelf/Pending?title=Salt+Road&author=Mira+C', {
      method: 'DELETE',
    });
    await removePendingRequest('Solo', null);
    expect(req).toHaveBeenCalledWith('/Cadence/Books/Shelf/Pending?title=Solo', {
      method: 'DELETE',
    });
  });

  it('adds and removes one book by its encoded id', async () => {
    req.mockResolvedValue(undefined);
    await addToShelf('id/1');
    expect(req).toHaveBeenCalledWith('/Cadence/Books/id%2F1/Shelf', { method: 'PUT' });
    await removeFromShelf('id/1');
    expect(req).toHaveBeenCalledWith('/Cadence/Books/id%2F1/Shelf', { method: 'DELETE' });
  });

  it('adds many in one write and returns the shelf as stored', async () => {
    req.mockResolvedValueOnce({ Books: [{ ItemId: 'a', AddedAt: 't' }] });
    expect(await addManyToShelf(['a'])).toEqual({ a: 't' });
    expect(req).toHaveBeenCalledWith('/Cadence/Books/Shelf', {
      method: 'POST',
      body: { ItemIds: ['a'] },
    });
    req.mockResolvedValueOnce({});
    expect(await addManyToShelf([])).toEqual({});
  });
});
