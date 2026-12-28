import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../lib/jellyfinPlayHistory', () => ({ recordPastPlays: vi.fn() }));
import { recordPastPlays } from '../../lib/jellyfinPlayHistory';
import { setSession } from '../../lib/sessionStore';
import { __resetReachability, markReachable, markUnreachable } from '../../lib/reachabilityStore';
import { RequestTimeout } from '../../lib/jellyfinErrors';
import { writeForceOffline } from '../settings/forceOfflineStore';
import { pendingPlays, playOutboxStore, queuePlay, type PendingPlay } from './playOutbox';
import { startPlayOutboxSync } from './playOutboxSync';

const settle = () => new Promise((r) => setTimeout(r, 0));
const none = () => Promise.resolve<PendingPlay[]>([]);

describe('startPlayOutboxSync', () => {
  let stop: () => void = () => undefined;
  const qc = { invalidateQueries: vi.fn(() => Promise.resolve()) };
  beforeEach(() => {
    vi.mocked(recordPastPlays).mockResolvedValue();
  });
  afterEach(() => {
    stop();
    vi.resetAllMocks();
    playOutboxStore.set({});
    writeForceOffline(false);
    __resetReachability();
    setSession(null);
  });

  it('records pending plays at start (a restart with plays on disk) and refreshes the play shelves', async () => {
    setSession({ token: 't', userId: 'u1' });
    queuePlay('a', false, '2026-01-01T00:00:00Z');
    queuePlay('a', false, '2026-01-01T00:03:00Z');
    stop = startPlayOutboxSync(qc, none);
    await settle();
    expect(recordPastPlays).toHaveBeenCalledWith('a', {
      plays: 2,
      lastAt: '2026-01-01T00:03:00Z',
      audiobook: false,
    });
    expect(pendingPlays()).toEqual([]);
    expect(qc.invalidateQueries).toHaveBeenCalledWith({ queryKey: ['home', 'recently-played'] });
    expect(qc.invalidateQueries).toHaveBeenCalledWith({ queryKey: ['home', 'on-repeat'] });
  });

  it('waits while offline, then records when the server answers again', async () => {
    setSession({ token: 't', userId: 'u1' });
    markUnreachable();
    queuePlay('a', false);
    stop = startPlayOutboxSync(qc, none);
    await settle();
    expect(recordPastPlays).not.toHaveBeenCalled();
    markReachable();
    await settle();
    expect(recordPastPlays).toHaveBeenCalledTimes(1);
  });

  it('waits for a session, and for offline mode to be switched off', async () => {
    writeForceOffline(true);
    stop = startPlayOutboxSync(qc, none);
    setSession({ token: 't', userId: 'u1' });
    queuePlay('a', false);
    await settle();
    expect(recordPastPlays).not.toHaveBeenCalled();
    writeForceOffline(false);
    await settle();
    expect(recordPastPlays).toHaveBeenCalledTimes(1);
  });

  it('drains what the native reporter could not deliver into the outbox first', async () => {
    setSession({ token: 't', userId: 'u1' });
    const native = vi.fn(() =>
      Promise.resolve<PendingPlay[]>([
        { id: 'n', at: '2026-01-01T00:00:00Z', audiobook: true, plays: 1, position: 30 },
      ]),
    );
    stop = startPlayOutboxSync(qc, native);
    await settle();
    expect(native).toHaveBeenCalled();
    expect(recordPastPlays).toHaveBeenCalledWith('n', {
      plays: 1,
      lastAt: '2026-01-01T00:00:00Z',
      audiobook: true,
      position: 30,
    });
  });

  it('keeps what could not be sent and tries again when the app comes back to the foreground', async () => {
    setSession({ token: 't', userId: 'u1' });
    vi.mocked(recordPastPlays).mockRejectedValueOnce(new RequestTimeout());
    queuePlay('a', false);
    stop = startPlayOutboxSync(qc, none);
    await settle();
    expect(pendingPlays()).toHaveLength(1);
    expect(qc.invalidateQueries).not.toHaveBeenCalled();
    document.dispatchEvent(new Event('visibilitychange'));
    await settle();
    expect(recordPastPlays).toHaveBeenCalledTimes(2);
    expect(pendingPlays()).toEqual([]);
  });

  it('does nothing with an empty outbox', async () => {
    setSession({ token: 't', userId: 'u1' });
    stop = startPlayOutboxSync(qc, none);
    await settle();
    expect(recordPastPlays).not.toHaveBeenCalled();
    expect(qc.invalidateQueries).not.toHaveBeenCalled();
  });
});
