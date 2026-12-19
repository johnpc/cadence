import { afterEach, describe, expect, it } from 'vitest';
import { forgetPending, pendingItem, readPending, rememberPending } from './pendingDownloads';
import type { JellyfinItem } from '../../lib/jellyfinTypes';

const track = (Id: string): JellyfinItem => ({ Id, Name: Id, Type: 'Audio' });

afterEach(() => localStorage.clear());

describe('pendingDownloads', () => {
  it('remembers, reads and forgets in-flight tracks on disk', () => {
    rememberPending(track('a'));
    rememberPending(track('b'));
    expect(pendingItem('a')?.Name).toBe('a');
    expect(readPending().map((t) => t.Id)).toEqual(['a', 'b']);
    forgetPending('a');
    forgetPending('zzz'); // unknown: no-op
    expect(readPending().map((t) => t.Id)).toEqual(['b']);
    expect(pendingItem('a')).toBeUndefined();
  });

  it('survives a corrupt or foreign value', () => {
    localStorage.setItem('cadence.downloads.pending', 'not json');
    expect(readPending()).toEqual([]);
    localStorage.setItem('cadence.downloads.pending', '[1,2]');
    expect(readPending()).toEqual([]);
  });
});
