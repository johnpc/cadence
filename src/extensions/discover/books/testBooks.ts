/** Fixture books shared by the book Discover unit tests. */
import type { BookEdition, DiscoverBook } from './bookDiscoverTypes';

export const SALT_ROAD: DiscoverBook = {
  Source: 'Hardcover',
  Key: 'hc:101',
  Title: 'The Salt Road',
  Author: 'Mira Castellan',
  Cover: 'https://img/salt.jpg',
  Year: 2024,
  ReleaseDate: '2026-12-12',
  AudioSeconds: 37_800,
  Readers: 16_400,
  Rating: 4.42,
  RatingsCount: 1_200,
  HasAudiobook: true,
  Genres: ['Fantasy', 'Adventure', 'Epic', 'Extra'],
  Url: 'https://hardcover.app/books/the-salt-road',
  Availability: 'NotOnCadence',
  JellyfinItemId: null,
};

export const HARBOR_WINDS: DiscoverBook = {
  Source: 'OpenLibrary',
  Key: 'ol:OL2W',
  Title: 'Harbor Winds',
  Author: 'Mara Quill',
  Cover: null,
  Year: 2022,
  Readers: null,
  Rating: null,
  RatingsCount: null,
  HasAudiobook: null,
  Genres: [],
  Url: null,
  Availability: 'OnCadence',
  JellyfinItemId: 'abcdef1234567890abcdef1234567890',
};

export const M4B: BookEdition = {
  Id: 'e1',
  Title: 'The Salt Road (Unabridged)',
  Author: 'Mira Castellan',
  Narrator: 'Ines Varga',
  Format: 'm4b',
  Length: '11h 20m',
  Size: '320 MB',
  Seeders: 42,
  TorrentLink: 'https://mam/t/1',
};

export const MP3: BookEdition = {
  Id: 'e2',
  Title: 'The Salt Road',
  Author: 'Mira Castellan',
  Narrator: null,
  Format: 'mp3',
  Length: null,
  Size: '410 MB',
  Seeders: 1,
  TorrentLink: 'https://mam/t/2',
};
