import { describe, expect, it } from 'vitest';
import {
  albumCopy,
  artistCopy,
  playlistBodyState,
  playlistCopy,
  releaseDateLabel,
  songCount,
  trackMark,
} from './discoverCopy';

const album = (Availability: 'OnCadence' | 'NotOnCadence' | 'BeingAdded') => ({
  Artist: 'Ada Vance',
  ReleaseDate: '2026-12-12',
  Availability,
});

describe('discoverCopy — the whole matrix', () => {
  describe('artist', () => {
    it.each([
      ['trending', 'OnCadence', 'Trending on Deezer', 'Already on Cadence', 'open', 'Open'],
      [
        'trending',
        'NotOnCadence',
        'Trending on Deezer',
        'Not on Cadence yet',
        'add',
        'Add to Cadence',
      ],
      ['search', 'OnCadence', 'Artist', 'Already on Cadence', 'open', 'Open'],
      ['search', 'NotOnCadence', 'Artist', 'Not on Cadence yet', 'add', 'Add to Cadence'],
    ] as const)('%s + %s', (context, availability, kicker, status, kind, label) => {
      expect(artistCopy(context, availability)).toEqual({
        kicker,
        status,
        action: { kind, label },
      });
    });

    it.each(['trending', 'search'] as const)('%s + BeingAdded has no action', (context) => {
      const copy = artistCopy(context, 'BeingAdded');
      expect(copy.status).toBe('Being added to Cadence');
      expect(copy.action).toBeNull();
    });
  });

  describe('album', () => {
    it('new + OnCadence → dated kicker / Already on Cadence / Play', () => {
      expect(albumCopy('new', album('OnCadence'), 'en-US')).toEqual({
        kicker: 'New release · Dec 12',
        status: 'Already on Cadence',
        action: { kind: 'play', label: 'Play' },
      });
    });

    it('new + NotOnCadence → explains that adding it adds the artist', () => {
      expect(albumCopy('new', album('NotOnCadence'), 'en-US')).toEqual({
        kicker: 'New release · Dec 12',
        status: 'Not on Cadence yet — adding it adds all of Ada Vance',
        action: { kind: 'add', label: 'Add to Cadence' },
      });
    });

    it('new + BeingAdded → the artist is tracked, look for it now', () => {
      expect(albumCopy('new', album('BeingAdded'), 'en-US')).toEqual({
        kicker: 'New release · Dec 12',
        status: 'Ada Vance is tracked on Cadence — this album is on its way',
        action: { kind: 'look', label: 'Look for it now' },
      });
    });

    it.each([
      ['OnCadence', 'Already on Cadence', 'play'],
      ['NotOnCadence', 'Not on Cadence yet — adding it adds all of Ada Vance', 'add'],
      ['BeingAdded', 'Ada Vance is tracked on Cadence — this album is on its way', 'look'],
    ] as const)('trending + %s keeps the Trending kicker', (availability, status, kind) => {
      const copy = albumCopy('trending', album(availability), 'en-US');
      expect(copy.kicker).toBe('Trending on Deezer');
      expect(copy.status).toBe(status);
      expect(copy.action?.kind).toBe(kind);
    });

    it('a new release without a date is just "New release"', () => {
      expect(albumCopy('new', { ...album('OnCadence'), ReleaseDate: null }).kicker).toBe(
        'New release',
      );
    });
  });

  describe('release date', () => {
    it('formats yyyy-MM-dd as a short month + day, timezone-proof', () => {
      expect(releaseDateLabel('2026-01-01', 'en-US')).toBe('Jan 1');
      expect(releaseDateLabel('2026-12-31', 'en-US')).toBe('Dec 31');
    });
    it('is null for a missing or unparseable date', () => {
      expect(releaseDateLabel(null)).toBeNull();
      expect(releaseDateLabel('soon', 'en-US')).toBeNull();
    });
  });

  describe('playlist page body', () => {
    it('not found wins over whatever coverage did', () => {
      expect(playlistBodyState(true, { isLoading: true, isError: true, tracks: 3 })).toEqual({
        isLoading: false,
        isError: false,
        isEmpty: true,
        emptyTitle: 'Playlist not found',
        emptyMessage: 'Deezer has no public playlist at this address.',
      });
    });

    it('otherwise coverage drives loading / error / empty', () => {
      expect(
        playlistBodyState(false, { isLoading: true, isError: false, tracks: 0 }),
      ).toMatchObject({
        isLoading: true,
        isError: false,
        isEmpty: true,
        emptyTitle: 'No songs to show',
      });
      expect(
        playlistBodyState(false, { isLoading: false, isError: true, tracks: 0 }),
      ).toMatchObject({ isError: true });
      expect(
        playlistBodyState(false, { isLoading: false, isError: false, tracks: 4 }),
      ).toMatchObject({ isEmpty: false });
    });
  });

  describe('playlist', () => {
    const pl = { TrackCount: 40, Following: false };

    it('unknown coverage → checking', () => {
      expect(playlistCopy(pl, undefined)).toEqual({
        kicker: 'Deezer playlist · 40 songs',
        status: 'Checking what’s on Cadence…',
        action: { kind: 'follow', label: 'Follow' },
      });
    });

    it('all on → All N songs are on Cadence now / Follow', () => {
      expect(playlistCopy(pl, { Total: 40, OnCadence: 40 })).toEqual({
        kicker: 'Deezer playlist · 40 songs',
        status: 'All 40 songs are on Cadence now',
        action: { kind: 'follow', label: 'Follow' },
      });
    });

    it('partial → X of N songs on Cadence now / Follow and sync', () => {
      expect(playlistCopy(pl, { Total: 40, OnCadence: 12 })).toEqual({
        kicker: 'Deezer playlist · 40 songs',
        status: '12 of 40 songs on Cadence now · the rest sync in over time',
        action: { kind: 'follow', label: 'Follow and sync' },
      });
    });

    it('none → Nothing on Cadence yet / Follow and sync', () => {
      expect(playlistCopy(pl, { Total: 40, OnCadence: 0 })).toEqual({
        kicker: 'Deezer playlist · 40 songs',
        status: 'Nothing on Cadence yet · songs sync in over time after you follow',
        action: { kind: 'follow', label: 'Follow and sync' },
      });
    });

    it('an empty playlist is "nothing yet", not "all on"', () => {
      expect(playlistCopy({ TrackCount: 0, Following: false }, { Total: 0, OnCadence: 0 })).toEqual(
        {
          kicker: 'Deezer playlist · 0 songs',
          status: 'Nothing on Cadence yet · songs sync in over time after you follow',
          action: { kind: 'follow', label: 'Follow and sync' },
        },
      );
    });

    it('following → In Your Library / Kept in sync with Deezer / Open, whatever the coverage', () => {
      const expected = {
        kicker: 'In Your Library',
        status: 'Kept in sync with Deezer',
        action: { kind: 'open', label: 'Open' },
      };
      expect(playlistCopy({ ...pl, Following: true }, undefined)).toEqual(expected);
      expect(playlistCopy({ ...pl, Following: true }, { Total: 40, OnCadence: 3 })).toEqual(
        expected,
      );
    });

    it('counts one song in the singular', () => {
      expect(songCount(1)).toBe('1 song');
      expect(songCount(2)).toBe('2 songs');
      expect(playlistCopy({ TrackCount: 1, Following: false }, undefined).kicker).toBe(
        'Deezer playlist · 1 song',
      );
    });
  });

  it('marks a track On Cadence or Syncs in later', () => {
    expect(trackMark('OnCadence')).toBe('On Cadence');
    expect(trackMark('NotOnCadence')).toBe('Syncs in later');
    expect(trackMark('BeingAdded')).toBe('Syncs in later');
  });
});
