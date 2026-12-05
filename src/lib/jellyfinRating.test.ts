import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('./jellyfinFetch', () => ({ request: vi.fn(async () => undefined) }));
vi.mock('./sessionStore', () => ({ getSession: vi.fn(() => ({ token: 't', userId: 'u1' })) }));

import { request } from './jellyfinFetch';
import { clearItemRating, likeItem } from './jellyfinRating';

beforeEach(() => {
  vi.mocked(request).mockClear();
});

describe('jellyfinRating', () => {
  it('posts a thumbs-up for the user', async () => {
    await likeItem('abc');
    expect(request).toHaveBeenCalledWith('/UserItems/abc/Rating?userId=u1&likes=true', {
      method: 'POST',
    });
  });

  it('clears the rating with DELETE', async () => {
    await clearItemRating('abc');
    expect(request).toHaveBeenCalledWith('/UserItems/abc/Rating?userId=u1', { method: 'DELETE' });
  });
});
