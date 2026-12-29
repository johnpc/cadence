import { useRef } from 'react';
import { BookRow } from './BookRow';
import { LetterRail } from './LetterRail';
import { letterSections } from './letterIndex';
import type { Book } from './groupBooks';

/** The main book list. Alphabetical and unfiltered by search, it is split into
 * letter sections with an A–Z rail that jumps to them; otherwise (a search, a
 * date sort) it is the plain list in the given order. `dated` (the Finished
 * view under a non-default sort or a search) keeps each row's finish date. */
export function AudiobookSections({
  books,
  indexed,
  dated = false,
  addable = false,
}: {
  books: Book[];
  indexed: boolean;
  dated?: boolean;
  /** Catalog rows: each carries an add-to-bookshelf control. */
  addable?: boolean;
}) {
  const list = useRef<HTMLDivElement>(null);
  const sections = indexed ? letterSections(books) : [];
  if (sections.length < 2) {
    return (
      <>
        {books.map((book) => (
          <BookRow key={book.id} book={book} dated={dated} addable={addable} />
        ))}
      </>
    );
  }
  const available = new Set(sections.map((s) => s.letter));
  const jump = (letter: string) =>
    list.current
      ?.querySelector<HTMLElement>(`[data-letter-section="${letter}"]`)
      ?.scrollIntoView({ block: 'start' });
  return (
    <div ref={list} className="ab-list ab-list--indexed" data-testid="audiobook-sections">
      <div className="letter-rail-dock">
        <LetterRail available={available} onJump={jump} />
      </div>
      {sections.map((s) => (
        <section key={s.letter} data-letter-section={s.letter}>
          <h3
            className="cad-kicker ab-letter-section__label"
            aria-label={s.letter === '#' ? 'Numbers and symbols' : s.letter}
          >
            {s.letter}
          </h3>
          {s.books.map((book) => (
            <BookRow key={book.id} book={book} dated={dated} addable={addable} />
          ))}
        </section>
      ))}
    </div>
  );
}
