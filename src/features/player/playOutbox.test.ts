import { afterEach, describe, expect, it } from 'vitest';
import { setSession } from '../../lib/sessionStore';
import { HttpError, RequestTimeout, Unauthenticated } from '../../lib/jellyfinErrors';
import {
  MAX_PENDING_PLAYS,
  addPendingPlays,
  notePosition,
  parsePlayOutbox,
  pendingPlays,
  playOutboxStore,
  queuePlay,
  type PastPlays,
} from './playOutbox';
import { flushPlays, groupPlays, shouldKeep } from './playOutboxFlush';

describe('playOutbox', () => {
  afterEach(() => {
    playOutboxStore.set({});
    setSession(null);
  });

  it('keeps plays per user, oldest first, and nothing without a session', () => {
    queuePlay('a', false, '2026-01-01T00:00:00Z');
    expect(pendingPlays('u1')).toEqual([]);
    setSession({ token: 't', userId: 'u1' });
    queuePlay('a', false, '2026-01-01T00:00:00Z');
    queuePlay('b', true, '2026-01-01T00:01:00Z');
    expect(pendingPlays()).toEqual([
      { id: 'a', at: '2026-01-01T00:00:00Z', audiobook: false, plays: 1 },
      { id: 'b', at: '2026-01-01T00:01:00Z', audiobook: true, plays: 1 },
    ]);
    setSession({ token: 't', userId: 'u2' });
    expect(pendingPlays()).toEqual([]);
  });

  it('survives a restart (persisted as JSON) and drops junk on the way back in', () => {
    setSession({ token: 't', userId: 'u1' });
    queuePlay('a', false, '2026-01-01T00:00:00Z');
    const raw = JSON.parse(localStorage.getItem('cadence.play-outbox') ?? '{}');
    expect(raw.u1).toHaveLength(1);
    expect(playOutboxStore.get()).toEqual({
      u1: [{ id: 'a', at: '2026-01-01T00:00:00Z', audiobook: false, plays: 1 }],
    });
  });

  it('rehydration drops junk payloads and junk entries, keeping the rest', () => {
    const good = { id: 'a', at: '2026-01-01T00:00:00Z', audiobook: false, plays: 1 };
    expect(parsePlayOutbox(null)).toEqual({});
    expect(parsePlayOutbox('nope')).toEqual({});
    expect(parsePlayOutbox([good])).toEqual({});
    expect(
      parsePlayOutbox({
        u1: [good, { id: 'b' }, null, 'x', { id: 'c', at: 1, plays: 1 }],
        u2: 'junk',
        u3: [],
      }),
    ).toEqual({ u1: [good] });
  });

  it('a position goes on the book’s latest pending entry, or a position-only entry', () => {
    setSession({ token: 't', userId: 'u1' });
    queuePlay('bk', true, '2026-01-01T00:00:00Z');
    queuePlay('song', false, '2026-01-01T00:05:00Z');
    notePosition('bk', 600);
    expect(pendingPlays()[0]).toMatchObject({ id: 'bk', plays: 1, position: 600 });
    notePosition('bk', 650);
    expect(pendingPlays()[0]).toMatchObject({ position: 650 });
    expect(pendingPlays()).toHaveLength(2);
    // No pending Start for this book (it landed online): a position-only entry.
    notePosition('other', 42, '2026-01-01T00:10:00Z');
    expect(pendingPlays()[2]).toEqual({
      id: 'other',
      at: '2026-01-01T00:10:00Z',
      audiobook: true,
      plays: 0,
      position: 42,
    });
    // A zero position is nothing to keep.
    notePosition('zero', 0);
    expect(pendingPlays()).toHaveLength(3);
  });

  it('caps the outbox, letting the oldest go', () => {
    setSession({ token: 't', userId: 'u1' });
    addPendingPlays(
      Array.from({ length: MAX_PENDING_PLAYS + 3 }, (_, i) => ({
        id: `t${i}`,
        at: '2026-01-01T00:00:00Z',
        audiobook: false,
        plays: 1,
      })),
    );
    expect(pendingPlays()).toHaveLength(MAX_PENDING_PLAYS);
    expect(pendingPlays()[0].id).toBe('t3');
  });

  it('groups by item: plays add up, the newest start wins, the last position sticks', () => {
    const grouped = groupPlays([
      { id: 'a', at: '2026-01-01T00:02:00Z', audiobook: false, plays: 1 },
      { id: 'bk', at: '2026-01-01T00:03:00Z', audiobook: true, plays: 1, position: 10 },
      { id: 'a', at: '2026-01-01T00:01:00Z', audiobook: false, plays: 1 },
      { id: 'bk', at: '2026-01-01T00:09:00Z', audiobook: true, plays: 0, position: 99 },
    ]);
    expect([...grouped.entries()]).toEqual([
      ['a', { plays: 2, lastAt: '2026-01-01T00:02:00Z', audiobook: false }],
      ['bk', { plays: 1, lastAt: '2026-01-01T00:09:00Z', audiobook: true, position: 99 }],
    ]);
  });

  it('flush: accepted items are cleared, refused ones dropped, unreachable stops and keeps', async () => {
    setSession({ token: 't', userId: 'u1' });
    queuePlay('ok', false, '2026-01-01T00:00:00Z');
    queuePlay('gone', false, '2026-01-01T00:01:00Z');
    queuePlay('ok', false, '2026-01-01T00:02:00Z');
    queuePlay('later', false, '2026-01-01T00:03:00Z');
    queuePlay('never-reached', false, '2026-01-01T00:04:00Z');
    const sent: Array<[string, PastPlays]> = [];
    const send = async (id: string, plays: PastPlays) => {
      if (id === 'gone') throw new HttpError(404);
      if (id === 'later') throw new RequestTimeout();
      sent.push([id, plays]);
    };
    expect(await flushPlays(send)).toBe(1);
    expect(sent).toEqual([['ok', { plays: 2, lastAt: '2026-01-01T00:02:00Z', audiobook: false }]]);
    expect(pendingPlays().map((p) => p.id)).toEqual(['later', 'never-reached']);
    // Back online: the rest goes.
    expect(await flushPlays(async () => undefined)).toBe(2);
    expect(pendingPlays()).toEqual([]);
  });

  it('a dead session keeps the plays (they belong to the user, not the token)', async () => {
    setSession({ token: 't', userId: 'u1' });
    queuePlay('a', false);
    expect(
      await flushPlays(async () => {
        throw new Unauthenticated();
      }),
    ).toBe(0);
    expect(pendingPlays()).toHaveLength(1);
    expect(shouldKeep(new Unauthenticated())).toBe(true);
    expect(shouldKeep(new HttpError(500))).toBe(false);
    expect(shouldKeep(new TypeError('Failed to fetch'))).toBe(true);
  });
});
