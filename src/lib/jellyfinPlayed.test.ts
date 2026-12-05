import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('./jellyfinFetch', () => ({ request: vi.fn(async () => undefined) }));
vi.mock('./sessionStore', () => ({ getSession: vi.fn(() => ({ token: 't', userId: 'u1' })) }));

import { request } from './jellyfinFetch';
import { getSession } from './sessionStore';
import { markPlayed, unmarkPlayed } from './jellyfinPlayed';

beforeEach(() => {
  vi.mocked(request).mockClear();
});

describe('jellyfinPlayed', () => {
  it('marks an item played via the user-scoped route', async () => {
    await markPlayed('abc');
    expect(request).toHaveBeenCalledWith('/UserPlayedItems/abc?userId=u1', { method: 'POST' });
  });

  it('clears the played flag with DELETE', async () => {
    await unmarkPlayed('abc');
    expect(request).toHaveBeenCalledWith('/UserPlayedItems/abc?userId=u1', { method: 'DELETE' });
  });

  it('sends an empty userId when there is no session', async () => {
    vi.mocked(getSession).mockReturnValueOnce(null);
    await markPlayed('abc');
    expect(request).toHaveBeenCalledWith('/UserPlayedItems/abc?userId=', { method: 'POST' });
  });
});
