import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { FinishedSections } from './FinishedSections';
import { renderWithProviders, stubPlayer } from '../../test/renderWithProviders';
import type { Book } from './groupBooks';
import type { JellyfinItem } from '../../lib/jellyfinTypes';

const done = (title: string, date?: string): Book => {
  const p = {
    Id: title,
    Name: title,
    Type: 'AudioBook',
    AlbumArtist: 'Author',
    UserData: { Played: true, LastPlayedDate: date },
  } as JellyfinItem;
  return { id: title, title, book: p, parts: [p] };
};

describe('FinishedSections', () => {
  it('lists finished books under year headlines with counts, rows dated', () => {
    renderWithProviders(
      <FinishedSections
        books={[
          done('Tide Clock', '2026-11-20T12:00:00.000Z'),
          done('Zero Hour', '2026-01-02T12:00:00.000Z'),
          done('Kestrel Hour', '2025-03-01T12:00:00.000Z'),
          done('Old One'),
        ]}
      />,
      { player: stubPlayer() },
    );
    const years = screen.getAllByTestId('finished-year');
    expect(years.map((y) => y.getAttribute('data-year'))).toEqual(['2026', '2025', '']);
    expect(within(years[0]).getByRole('heading', { level: 2 })).toHaveTextContent('2026');
    expect(within(years[0]).getByTestId('finished-year-count')).toHaveTextContent('2 books');
    expect(within(years[1]).getByTestId('finished-year-count')).toHaveTextContent('1 book');
    expect(within(years[2]).getByRole('heading', { level: 2 })).toHaveTextContent('Date unknown');
    expect(within(years[0]).getAllByTestId('book-row')[0]).toHaveTextContent(
      'Finished Nov 20, 2026',
    );
    expect(within(years[2]).getByTestId('book-row')).toHaveTextContent(/Finished$/);
  });
});
