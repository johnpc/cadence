import { describe, expect, it } from 'vitest';
import { parseSeriesFromTitle } from './parseSeriesFromTitle';

describe('parseSeriesFromTitle', () => {
  it('reads "Title (Series, Book N)" — the common Audible shape', () => {
    expect(
      parseSeriesFromTitle(
        'A Drop of Corruption: An Ana and Din Mystery (Shadow of the Leviathan, Book 2)',
      ),
    ).toEqual({
      name: 'Shadow of the Leviathan',
      position: 2,
      title: 'A Drop of Corruption: An Ana and Din Mystery',
    });
  });

  it('accepts #N, Vol., Volume and Book without a comma, and decimals', () => {
    expect(parseSeriesFromTitle('Heir of Fire (Throne of Glass #3)')).toMatchObject({
      name: 'Throne of Glass',
      position: 3,
      title: 'Heir of Fire',
    });
    expect(parseSeriesFromTitle('Dune Messiah (Dune, Vol. 2)')).toMatchObject({ position: 2 });
    expect(parseSeriesFromTitle('Pines (Wayward Pines Book 1)')).toMatchObject({
      name: 'Wayward Pines',
      position: 1,
    });
    expect(
      parseSeriesFromTitle('The Assassin and the Pirate Lord (Throne of Glass, Book 0.5)'),
    ).toMatchObject({ position: 0.5 });
  });

  it('reads a trailing "Title: Series, Book N", after the LAST separator', () => {
    expect(parseSeriesFromTitle('Oathbringer: The Stormlight Archive, Book 3')).toEqual({
      name: 'The Stormlight Archive',
      position: 3,
      title: 'Oathbringer',
    });
    expect(
      parseSeriesFromTitle(
        'Agatha Christie: The Mysterious Affair at Styles - Hercule Poirot, Book 1',
      ),
    ).toEqual({
      name: 'Hercule Poirot',
      position: 1,
      title: 'Agatha Christie: The Mysterious Affair at Styles',
    });
    expect(parseSeriesFromTitle('Red Rising - Book 1')).toBeNull(); // no series name at all
  });

  it('ignores release qualifiers wherever they sit', () => {
    expect(
      parseSeriesFromTitle('A Game of Thrones: A Song of Ice and Fire, Book 1 (Unabridged)'),
    ).toEqual({ name: 'A Song of Ice and Fire', position: 1, title: 'A Game of Thrones' });
    expect(parseSeriesFromTitle('Dune (Dune Chronicles, Book 1) (Unabridged)')).toEqual({
      name: 'Dune Chronicles',
      position: 1,
      title: 'Dune',
    });
  });

  it('never splits inside a hyphenated word, and needs a whole-word marker', () => {
    for (const t of [
      'Harry Potter and the Half-Blood Prince, Book 6',
      'Spider-Man, Book 2',
      'The Social Network (Facebook 2)',
      'Nocturnes (Piano 2)',
      'The Pianist (Casino 3)',
      'Beethoven: Symphony No. 5',
      'The No. 1 Ladies’ Detective Agency',
      'Slaughterhouse-Five',
      '2001: A Space Odyssey',
      'Section 31: Control (Star Trek)',
      'Kafka on the Shore (Vintage International)',
    ]) {
      expect(parseSeriesFromTitle(t), t).toBeNull();
    }
  });

  it('reads a leading "Series, Book N: Title"', () => {
    expect(parseSeriesFromTitle('The Expanse, Book 4: Cibola Burn')).toEqual({
      name: 'The Expanse',
      position: 4,
      title: 'Cibola Burn',
    });
  });

  it('reads "Series 02 - Title"', () => {
    expect(parseSeriesFromTitle('Discworld 02 - The Light Fantastic')).toEqual({
      name: 'Discworld',
      position: 2,
      title: 'The Light Fantastic',
    });
  });

  it('leaves ordinary parentheticals and plain titles alone', () => {
    for (const t of [
      'The Institute (Unabridged)',
      'Project Hail Mary (Narrated by Ray Porter)',
      'Beloved (1987)',
      'Home Front (Part 2)',
      'Fahrenheit 451',
      'Catch-22',
      '1984',
      'Station Eleven: A Novel',
      'The 7 1/2 Deaths of Evelyn Hardcastle',
      'Apollo 13 - The Story',
      'Room 101 - A Memoir',
    ]) {
      expect(parseSeriesFromTitle(t), t).toBeNull();
    }
  });

  it('does not treat a bare number or a title-less match as a series', () => {
    expect(parseSeriesFromTitle('Book 2')).toBeNull();
    expect(parseSeriesFromTitle('(Dune, Book 2)')).toBeNull();
  });

  it('normalises whitespace in what it returns', () => {
    expect(parseSeriesFromTitle('  Cibola Burn   ( The  Expanse ,  Book 4 ) ')).toEqual({
      name: 'The Expanse',
      position: 4,
      title: 'Cibola Burn',
    });
  });
});
