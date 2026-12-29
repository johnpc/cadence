import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('../requests/lidarrApi', async () => {
  const real =
    await vi.importActual<typeof import('../requests/lidarrApi')>('../requests/lidarrApi');
  return {
    AlreadyAddedError: real.AlreadyAddedError,
    searchArtists: vi.fn(),
    getLibraryArtists: vi.fn(),
    getAddDefaults: vi.fn(),
    requestArtist: vi.fn(),
    searchArtistNow: vi.fn(),
  };
});
import * as lidarr from '../requests/lidarrApi';
import {
  addAlbumToCadence,
  addArtistToCadence,
  decideAlbumAdd,
  lookForAlbumNow,
  runAlbumAddPlan,
} from './addToCadence';
import type { LidarrArtist } from '../requests/lidarrTypes';

const ada: LidarrArtist = { artistName: 'Ada Vance', foreignArtistId: 'mb-ada' };
const tracked: LidarrArtist = { ...ada, id: 7 };
const album = { Title: 'Love Letters EP', Artist: 'Ada Vance' };
const defaults = { rootFolderPath: '/music', qualityProfileId: 1, metadataProfileId: 1 };

afterEach(() => {
  vi.resetAllMocks();
});

describe('decideAlbumAdd (pure)', () => {
  it('searches now when the top match is already tracked (by MusicBrainz id)', () => {
    expect(decideAlbumAdd(album, [tracked], [ada])).toEqual({
      kind: 'search',
      artistId: 7,
      toast: 'Ada Vance is already tracked — looking for Love Letters EP now',
    });
  });

  it('searches now when a tracked artist matches by name even if search found nothing', () => {
    const spelled = { ...tracked, artistName: 'ADA  VANCE' };
    expect(decideAlbumAdd(album, [spelled], [])).toMatchObject({ kind: 'search', artistId: 7 });
  });

  it('requests the whole artist when nobody tracks them yet', () => {
    expect(decideAlbumAdd(album, [], [ada])).toEqual({
      kind: 'request',
      artist: ada,
      toast: 'Adding Ada Vance to Cadence — including Love Letters EP',
    });
  });

  it('a tracked row without a Lidarr id cannot be commanded, so it is requested', () => {
    expect(decideAlbumAdd(album, [ada], [ada]).kind).toBe('request');
  });

  it('is unresolved when Lidarr knows nothing', () => {
    expect(decideAlbumAdd(album, [], [])).toEqual({
      kind: 'unresolved',
      toast: 'Couldn’t find Ada Vance to add',
    });
  });
});

describe('runAlbumAddPlan', () => {
  it('posts the ArtistSearch command for a search plan', async () => {
    const toast = await runAlbumAddPlan({ kind: 'search', artistId: 7, toast: 't' });
    expect(lidarr.searchArtistNow).toHaveBeenCalledWith(7);
    expect(toast).toBe('t');
  });

  it('requests the artist with the add defaults for a request plan', async () => {
    vi.mocked(lidarr.getAddDefaults).mockResolvedValue(defaults);
    await runAlbumAddPlan({ kind: 'request', artist: ada, toast: 't' });
    expect(lidarr.requestArtist).toHaveBeenCalledWith(ada, defaults);
  });

  it('treats an already-added artist as success', async () => {
    vi.mocked(lidarr.getAddDefaults).mockResolvedValue(defaults);
    vi.mocked(lidarr.requestArtist).mockRejectedValue(new lidarr.AlreadyAddedError());
    await expect(runAlbumAddPlan({ kind: 'request', artist: ada, toast: 'ok' })).resolves.toBe(
      'ok',
    );
  });

  it('surfaces other failures and the unresolved plan', async () => {
    vi.mocked(lidarr.getAddDefaults).mockResolvedValue(defaults);
    vi.mocked(lidarr.requestArtist).mockRejectedValue(new Error('boom'));
    await expect(runAlbumAddPlan({ kind: 'request', artist: ada, toast: 't' })).rejects.toThrow(
      'boom',
    );
    await expect(runAlbumAddPlan({ kind: 'unresolved', toast: 'nope' })).rejects.toThrow('nope');
  });
});

describe('the async shells', () => {
  it('addAlbumToCadence looks the artist up then runs the plan', async () => {
    vi.mocked(lidarr.getLibraryArtists).mockResolvedValue([tracked]);
    vi.mocked(lidarr.searchArtists).mockResolvedValue([ada]);
    const toast = await addAlbumToCadence(album);
    expect(lidarr.searchArtistNow).toHaveBeenCalledWith(7);
    expect(toast).toContain('already tracked');
  });

  it('addArtistToCadence requests the top match', async () => {
    vi.mocked(lidarr.searchArtists).mockResolvedValue([ada]);
    vi.mocked(lidarr.getAddDefaults).mockResolvedValue(defaults);
    await expect(addArtistToCadence('ada vance')).resolves.toBe('Adding Ada Vance to Cadence');
    expect(lidarr.requestArtist).toHaveBeenCalledWith(ada, defaults);
  });

  it('addArtistToCadence fails clearly when nothing matches', async () => {
    vi.mocked(lidarr.searchArtists).mockResolvedValue([]);
    await expect(addArtistToCadence('Nobody')).rejects.toThrow('Couldn’t find Nobody to add');
  });

  it('lookForAlbumNow commands the tracked artist, or says it is not tracked', async () => {
    vi.mocked(lidarr.getLibraryArtists).mockResolvedValue([tracked]);
    await expect(lookForAlbumNow(album)).resolves.toBe('Looking for Love Letters EP now');
    expect(lidarr.searchArtistNow).toHaveBeenCalledWith(7);
    vi.mocked(lidarr.getLibraryArtists).mockResolvedValue([]);
    await expect(lookForAlbumNow(album)).rejects.toThrow('isn’t tracked yet');
  });
});
