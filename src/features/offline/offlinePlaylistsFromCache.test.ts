import { describe, expect, it } from 'vitest';
import { offlinePlaylistsFromCache } from './offlinePlaylistsFromCache';
import type { JellyfinItem } from '../../lib/jellyfinTypes';

const t = (id: string): JellyfinItem => ({ Id: id, Name: id, Type: 'Audio' });

describe('offlinePlaylistsFromCache', () => {
  it('adds every named, cached playlist after the explicitly saved ones', () => {
    const out = offlinePlaylistsFromCache(
      [{ id: 'p1', name: 'Saved', trackIds: ['a'] }],
      [
        { Id: 'p1', Name: 'Saved (server name)' },
        { Id: 'p2', Name: 'Road Trip' },
      ],
      ['p2', 'p1'],
      (id) => (id === 'p2' ? [t('x'), t('y')] : [t('a')]),
    );
    expect(out).toEqual([
      { id: 'p1', name: 'Saved', trackIds: ['a'] },
      { id: 'p2', name: 'Road Trip', trackIds: ['x', 'y'] },
    ]);
  });

  it('skips cached playlists with no known name or no items', () => {
    const out = offlinePlaylistsFromCache(
      [],
      [{ Id: 'p2', Name: 'Road Trip' }],
      ['unknown', 'p2', 'empty'],
      (id) => (id === 'p2' ? [t('x')] : id === 'empty' ? [] : undefined),
    );
    expect(out.map((p) => p.id)).toEqual(['p2']);
  });
});
