import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('./bookShelfApi', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./bookShelfApi')>()),
  addToShelf: vi.fn(),
}));

import { addToShelf } from './bookShelfApi';
import { queryClient } from '../../lib/queryClient';
import { ensureShelved } from './shelfAutoAdd';
import { BOOK_SHELF_KEY } from './useBookShelf';

beforeEach(() => {
  vi.mocked(addToShelf).mockReset().mockResolvedValue(undefined);
  queryClient.clear();
  window.__CADENCE_CONFIG__ = { bookShelf: true };
});

describe('ensureShelved', () => {
  it('does nothing without the plugin', () => {
    window.__CADENCE_CONFIG__ = {};
    ensureShelved('a');
    expect(addToShelf).not.toHaveBeenCalled();
    expect(queryClient.getQueryData(BOOK_SHELF_KEY)).toBeUndefined();
  });

  it('leaves an already shelved book alone', () => {
    queryClient.setQueryData(BOOK_SHELF_KEY, { shelf: { a: 't' }, pending: [] });
    ensureShelved('a');
    expect(addToShelf).not.toHaveBeenCalled();
  });

  it('shelves a new book in the cache at once and tells the server', () => {
    queryClient.setQueryData(BOOK_SHELF_KEY, { shelf: { a: 't' }, pending: [] });
    ensureShelved('b');
    expect(queryClient.getQueryData(BOOK_SHELF_KEY)).toMatchObject({
      shelf: { a: 't', b: expect.any(String) },
    });
    expect(addToShelf).toHaveBeenCalledWith('b');
  });

  it('survives a refused write (the next refetch settles it)', async () => {
    vi.mocked(addToShelf).mockRejectedValue(new Error('no'));
    ensureShelved('c');
    await Promise.resolve();
    expect(queryClient.getQueryData(BOOK_SHELF_KEY)).toMatchObject({
      shelf: { c: expect.any(String) },
    });
  });
});
