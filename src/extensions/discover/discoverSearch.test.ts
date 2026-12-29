import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('../requests/lidarrApi', () => ({
  searchArtists: vi.fn(),
  getLibraryArtistIds: vi.fn(),
}));
vi.mock('../../lib/jellyfinArtists', () => ({ findArtistByName: vi.fn() }));
import * as lidarr from '../requests/lidarrApi';
import { findArtistByName } from '../../lib/jellyfinArtists';
import { decorateArtist, searchDiscoverArtists } from './discoverSearch';

const ada = {
  artistName: 'Ada Vance',
  foreignArtistId: 'mb-ada',
  remotePoster: 'http://p/ada.jpg',
};
const neon = { artistName: 'Neon Letters', foreignArtistId: 'mb-neon' };
const ghost = { artistName: 'Ghost Choir', foreignArtistId: 'mb-ghost' };

afterEach(() => {
  vi.resetAllMocks();
});

describe('decorateArtist (pure)', () => {
  it('is OnCadence when Jellyfin has the artist, whatever Lidarr says', () => {
    expect(decorateArtist(ada, 'jf-1', new Set(['mb-ada']))).toEqual({
      DeezerId: 'mb-ada',
      Name: 'Ada Vance',
      Picture: 'http://p/ada.jpg',
      Availability: 'OnCadence',
      JellyfinArtistId: 'jf-1',
    });
  });
  it('is BeingAdded when only Lidarr tracks it, else NotOnCadence', () => {
    expect(decorateArtist(neon, null, new Set(['mb-neon']))).toMatchObject({
      Availability: 'BeingAdded',
      Picture: null,
    });
    expect(decorateArtist(ghost, null, new Set())).toMatchObject({ Availability: 'NotOnCadence' });
  });
});

describe('searchDiscoverArtists', () => {
  it('decorates each Lidarr match against Jellyfin + Lidarr’s library', async () => {
    vi.mocked(lidarr.searchArtists).mockResolvedValue([ada, neon, ghost]);
    vi.mocked(lidarr.getLibraryArtistIds).mockResolvedValue(new Set(['mb-neon']));
    vi.mocked(findArtistByName).mockImplementation(async (name) =>
      name === 'Ada Vance' ? { Id: 'jf-ada', Name: 'Ada Vance', Type: 'MusicArtist' } : null,
    );
    const out = await searchDiscoverArtists('a');
    expect(out.map((a) => a.Availability)).toEqual(['OnCadence', 'BeingAdded', 'NotOnCadence']);
    expect(out[0].JellyfinArtistId).toBe('jf-ada');
  });

  it('returns [] without asking Jellyfin when Lidarr finds nothing', async () => {
    vi.mocked(lidarr.searchArtists).mockResolvedValue([]);
    await expect(searchDiscoverArtists('zzz')).resolves.toEqual([]);
    expect(findArtistByName).not.toHaveBeenCalled();
  });

  it('a failed Jellyfin or Lidarr-library lookup degrades to NotOnCadence', async () => {
    vi.mocked(lidarr.searchArtists).mockResolvedValue([ghost]);
    vi.mocked(lidarr.getLibraryArtistIds).mockRejectedValue(new Error('down'));
    vi.mocked(findArtistByName).mockRejectedValue(new Error('down'));
    const out = await searchDiscoverArtists('ghost', 1);
    expect(out).toHaveLength(1);
    expect(out[0].Availability).toBe('NotOnCadence');
  });
});
