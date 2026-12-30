import { describe, expect, it } from 'vitest';
import {
  bookAddState,
  bookCopy,
  bookDetailKicker,
  bookGrabBanner,
  bookKicker,
  bookMeta,
  communityCopy,
  communitySentence,
  compactCount,
  editionLabel,
  grabFailedToast,
  grabToast,
  sourceName,
} from './bookCopy';
import { M4B, MP3, SALT_ROAD } from './testBooks';
import type { DiscoverBook } from './bookDiscoverTypes';

const facts = (over: Partial<typeof SALT_ROAD>) => ({ ...SALT_ROAD, ...over });

describe('bookCopy', () => {
  it('kickers name the source, the release and the plain search result', () => {
    expect(bookKicker('trending', SALT_ROAD)).toBe('Trending on Hardcover');
    expect(bookKicker('trending', facts({ Source: 'OpenLibrary' }))).toBe(
      'Trending on Open Library',
    );
    expect(bookKicker('new', SALT_ROAD)).toBe('New release · 2024');
    expect(bookKicker('new', facts({ Year: null }))).toBe('New release');
    expect(bookKicker('popular', SALT_ROAD)).toBe('New release · Dec 12');
    expect(bookKicker('popular', facts({ ReleaseDate: null }))).toBe('New release · 2024');
    expect(bookKicker('popular', facts({ ReleaseDate: undefined, Year: null }))).toBe(
      'New release',
    );
    expect(bookKicker('search', SALT_ROAD)).toBe('Book');
    expect(bookDetailKicker(2024)).toBe('Book · 2024');
    expect(bookDetailKicker(null)).toBe('Book');
    expect(sourceName('OpenLibrary')).toBe('Open Library');
  });

  it('a book on Cadence says where it stands with your bookshelf', () => {
    const on = facts({ Availability: 'OnCadence' });
    expect(bookCopy('trending', on, 'enabled', 'shelved')).toMatchObject({
      status: 'On your bookshelf',
      action: { kind: 'open', label: 'Open' },
    });
    expect(bookCopy('trending', on, 'enabled', 'unshelved')).toMatchObject({
      status: 'Already on Cadence',
      action: { kind: 'shelve', label: 'Add to bookshelf' },
    });
    expect(bookCopy('trending', on, 'enabled', 'none').action).toEqual({
      kind: 'open',
      label: 'Open',
    });
    expect(
      bookCopy('search', facts({ Availability: 'BeingAdded' }), 'enabled', 'kept').status,
    ).toBe('Being added to Cadence · coming to your bookshelf');
  });

  it('the matrix: on Cadence → Open; being added → badge; not yet → Add (per BookGrab)', () => {
    expect(bookCopy('trending', facts({ Availability: 'OnCadence' }), 'enabled')).toEqual({
      kicker: 'Trending on Hardcover',
      status: 'Already on Cadence',
      action: { kind: 'open', label: 'Open' },
    });
    expect(bookCopy('search', facts({ Availability: 'BeingAdded' }), 'enabled')).toEqual({
      kicker: 'Book',
      status: 'Being added to Cadence',
      action: null,
    });
    expect(bookCopy('new', SALT_ROAD, 'enabled')).toEqual({
      kicker: 'New release · 2024',
      status: 'Not on Cadence yet',
      action: { kind: 'add', label: 'Add to Cadence' },
    });
    expect(bookCopy('new', SALT_ROAD, 'disabled').action).toEqual({
      kind: 'add',
      label: 'Can’t add right now',
    });
    expect(bookCopy('new', SALT_ROAD, 'hidden')).toMatchObject({
      status: 'Not on Cadence yet',
      action: null,
    });
  });

  it('a book with no audiobook edition has nothing to add', () => {
    expect(bookCopy('search', facts({ HasAudiobook: false }), 'enabled')).toMatchObject({
      status: 'No audiobook edition exists yet',
      action: null,
    });
    // Unknown is not "no": Add stays offered.
    expect(bookCopy('search', facts({ HasAudiobook: null }), 'enabled').action?.kind).toBe('add');
    // …and a book already on its way says so, whatever Hardcover thinks.
    expect(
      bookCopy('search', facts({ HasAudiobook: false, Availability: 'BeingAdded' }), 'enabled')
        .status,
    ).toBe('Being added to Cadence');
  });

  it('bookAddState: hidden without the flag or BookGrab, disabled while it is unwell', () => {
    expect(bookAddState(false, { State: 'Ready' })).toBe('hidden');
    expect(bookAddState(true, { State: 'NotConfigured' })).toBe('hidden');
    expect(bookAddState(true, { State: 'SessionProblem' })).toBe('disabled');
    expect(bookAddState(true, { State: 'Unreachable' })).toBe('disabled');
    expect(bookAddState(true, { State: 'Ready' })).toBe('enabled');
    expect(bookAddState(true, undefined)).toBe('enabled'); // health unknown yet → optimistic
  });

  it('the meta line: length first, one-decimal rating, compact readers — only what is known', () => {
    expect(bookMeta(SALT_ROAD)).toBe('10h 30m · ★ 4.4 · 16k readers');
    expect(bookMeta({ ...SALT_ROAD, AudioSeconds: null })).toBe('★ 4.4 · 16k readers');
    expect(bookMeta({ ...SALT_ROAD, AudioSeconds: undefined })).toBe('★ 4.4 · 16k readers');
    expect(bookMeta({ AudioSeconds: 2_700, Rating: null, Readers: null })).toBe('45m');
    expect(bookMeta({ Rating: 3, Readers: null })).toBe('★ 3.0');
    expect(bookMeta({ Rating: null, Readers: 1 })).toBe('1 reader');
    expect(bookMeta({ Rating: null, Readers: 0 })).toBeNull();
    expect(bookMeta({ Rating: null, Readers: null })).toBeNull();
    expect(compactCount(999)).toBe('999');
    expect(compactCount(1_234)).toBe('1.2k');
    expect(compactCount(1_000)).toBe('1k');
    expect(compactCount(16_400)).toBe('16k');
    expect(compactCount(1_100_000)).toBe('1.1M');
    expect(compactCount(12_000_000)).toBe('12M');
  });

  it('edition rows and grab toasts name narrator and format', () => {
    expect(editionLabel(M4B)).toBe('m4b · Ines Varga · 11h 20m · 320 MB · 42 seeders');
    expect(editionLabel(MP3)).toBe('mp3 · narrator unknown · 410 MB · 1 seeder');
    expect(grabToast('The Salt Road', M4B, false)).toBe(
      'Adding The Salt Road to Cadence — Ines Varga, m4b',
    );
    expect(grabToast('The Salt Road', MP3, false)).toBe(
      'Adding The Salt Road to Cadence — narrator unknown, mp3',
    );
    expect(grabToast('The Salt Road', M4B, true)).toBe('Already being added');
    expect(grabToast('The Salt Road', M4B, false, true)).toMatch(
      /^Adding The Salt Road to Cadence — .*\. It’ll land on your bookshelf when it arrives\.$/,
    );
    expect(grabToast('The Salt Road', M4B, true, true)).toBe('Already being added');
    expect(grabFailedToast('The Salt Road', 'BookGrab isn’t reachable right now')).toBe(
      'Couldn’t add The Salt Road — BookGrab isn’t reachable right now',
    );
  });

  it('the banner reads BookGrab’s message and hint, and is silent when ready', () => {
    expect(bookGrabBanner(undefined)).toBeNull();
    expect(bookGrabBanner({ State: 'Ready', Message: 'ok', Hint: null })).toBeNull();
    expect(
      bookGrabBanner({
        State: 'SessionProblem',
        Message: 'BookGrab has no MyAnonamouse session',
        Hint: 'Refresh the session cookie in BookGrab.',
      }),
    ).toBe(
      'Book downloads aren’t working right now — BookGrab has no MyAnonamouse session. Refresh the session cookie in BookGrab.',
    );
    expect(
      bookGrabBanner({ State: 'Unreachable', Message: 'BookGrab isn’t reachable', Hint: null }),
    ).toBe('Book downloads aren’t working right now — BookGrab isn’t reachable.');
  });
});

describe('bookMeta with fields the server omitted', () => {
  it('treats an undefined rating and reader count as unknown (the plugin drops null keys)', () => {
    const omitted = {} as Pick<DiscoverBook, 'Rating' | 'Readers'>;
    expect(bookMeta(omitted)).toBeNull();
    expect(
      bookMeta({ Rating: undefined, Readers: 16000 } as unknown as Pick<
        DiscoverBook,
        'Rating' | 'Readers'
      >),
    ).toBe('16k readers');
  });

  it('community sentences name readers, counts and you', () => {
    const base = { Readers: 3, UserName: null, Rating: null, Mine: false } as const;
    expect(communitySentence({ ...base, Kind: 'Finished' })).toBe('3 readers have finished this');
    expect(communitySentence({ ...base, Kind: 'Finished', Readers: 1 })).toBe(
      '1 reader has finished this',
    );
    expect(communitySentence({ ...base, Kind: 'Finished', Mine: true, Readers: 1 })).toBe(
      'You finished this',
    );
    expect(communitySentence({ ...base, Kind: 'Finished', Mine: true })).toBe(
      'You and 2 others have finished this',
    );
    expect(communitySentence({ ...base, Kind: 'Reading', Readers: 2 })).toBe(
      '2 readers are reading this now',
    );
    expect(communitySentence({ ...base, Kind: 'Reading', Readers: 1 })).toBe(
      '1 reader is reading this now',
    );
    expect(communitySentence({ ...base, Kind: 'Reading', Mine: true, Readers: 1 })).toBe(
      'You’re reading this',
    );
    expect(communitySentence({ ...base, Kind: 'Reading', Mine: true, Readers: 2 })).toBe(
      'You and 1 other are reading this',
    );
    expect(communitySentence({ ...base, Kind: 'Rated', UserName: 'mara', Rating: 5 })).toBe(
      'mara gave this 5 stars',
    );
    expect(communitySentence({ ...base, Kind: 'Rated', UserName: null, Rating: 1 })).toBe(
      'A reader gave this 1 star',
    );
    expect(communitySentence({ ...base, Kind: 'Rated', Mine: true, Rating: 4 })).toBe(
      'You gave this 4 stars',
    );
    expect(communitySentence({ ...base, Kind: 'Shelved', UserName: 'mara' })).toBe(
      'mara added this to their bookshelf',
    );
    expect(communitySentence({ ...base, Kind: 'Shelved', Mine: true })).toBe(
      'You added this to your bookshelf',
    );
  });

  it('community copy follows the shelf standing', () => {
    expect(communityCopy('shelved')).toEqual({
      kicker: 'From the community',
      status: 'On your bookshelf',
      action: { kind: 'open', label: 'Open' },
    });
    expect(communityCopy('unshelved').action).toEqual({
      kind: 'shelve',
      label: 'Add to bookshelf',
    });
    expect(communityCopy('none')).toMatchObject({
      status: 'Already on Cadence',
      action: { kind: 'open' },
    });
  });
});
