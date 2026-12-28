import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('./jellyfinFetch', () => ({ request: vi.fn() }));
import { request } from './jellyfinFetch';
import { setSession } from './sessionStore';
import { Unauthenticated } from './jellyfinErrors';
import { recordPastPlays } from './jellyfinPlayHistory';

const userData = (data: Record<string, unknown>) =>
  vi
    .mocked(request)
    .mockImplementation((_path, opts) =>
      Promise.resolve(opts?.method === 'POST' ? undefined : data),
    );
const posted = () => vi.mocked(request).mock.calls.find(([, o]) => o?.method === 'POST')?.[1]?.body;

describe('recordPastPlays', () => {
  afterEach(() => {
    vi.resetAllMocks();
    setSession(null);
  });

  it('adds the plays to the count, stamps the newest play, marks a song played', async () => {
    setSession({ token: 't', userId: 'u1' });
    userData({ PlayCount: 3, LastPlayedDate: '2026-01-01T00:00:00Z' });
    await recordPastPlays('s', { plays: 2, lastAt: '2026-01-02T00:00:00Z', audiobook: false });
    expect(request).toHaveBeenCalledWith('/UserItems/s/UserData?userId=u1');
    expect(posted()).toEqual({
      PlayCount: 5,
      LastPlayedDate: '2026-01-02T00:00:00Z',
      Played: true,
    });
  });

  it('never rewinds a last-played date the server moved past (a play made elsewhere since)', async () => {
    setSession({ token: 't', userId: 'u1' });
    userData({ PlayCount: 1, LastPlayedDate: '2026-01-03T00:00:00Z' });
    await recordPastPlays('bk', {
      plays: 1,
      lastAt: '2026-01-02T00:00:00Z',
      audiobook: true,
      position: 600,
    });
    // Still counts the play; neither the date nor the (older) position is written.
    expect(posted()).toEqual({ PlayCount: 2 });
  });

  it('an audiobook keeps its offline position and is not marked played', async () => {
    setSession({ token: 't', userId: 'u1' });
    userData({});
    await recordPastPlays('bk', {
      plays: 1,
      lastAt: '2026-01-02T00:00:00Z',
      audiobook: true,
      position: 61.5,
    });
    expect(posted()).toEqual({
      PlayCount: 1,
      LastPlayedDate: '2026-01-02T00:00:00Z',
      PlaybackPositionTicks: 615_000_000,
    });
  });

  it('rejects without a session, and passes a failed request through', async () => {
    await expect(
      recordPastPlays('s', { plays: 1, lastAt: '2026-01-02T00:00:00Z', audiobook: false }),
    ).rejects.toBeInstanceOf(Unauthenticated);
    setSession({ token: 't', userId: 'u1' });
    vi.mocked(request).mockRejectedValue(new TypeError('Failed to fetch'));
    await expect(
      recordPastPlays('s', { plays: 1, lastAt: '2026-01-02T00:00:00Z', audiobook: false }),
    ).rejects.toBeInstanceOf(TypeError);
  });
});
