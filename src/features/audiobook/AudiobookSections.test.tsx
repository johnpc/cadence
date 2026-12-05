import { fireEvent, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AudiobookSections } from './AudiobookSections';
import { renderWithProviders } from '../../test/renderWithProviders';
import type { Book } from './groupBooks';
import type { JellyfinItem } from '../../lib/jellyfinTypes';

const book = (title: string): Book => ({
  id: title,
  title,
  book: { Id: title, Name: title, Type: 'AudioBook' } as JellyfinItem,
  parts: [{ Id: title, Name: title, Type: 'AudioBook' } as JellyfinItem],
});
const books = [book('1984'), book('Anna Karenina'), book('Atlas'), book('Beloved')];

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn();
});

describe('AudiobookSections', () => {
  it('splits an indexed list into letter sections with a rail', () => {
    renderWithProviders(<AudiobookSections books={books} indexed />);
    const headings = screen.getAllByRole('heading', { level: 3 });
    expect(headings.map((h) => h.textContent)).toEqual(['#', 'A', 'B']);
    expect(screen.getByTestId('letter-rail')).toBeInTheDocument();
    expect(screen.getAllByTestId('book-row')).toHaveLength(4);
  });

  it('jumps to a letter by scrolling its section into view', () => {
    renderWithProviders(<AudiobookSections books={books} indexed />);
    // A keyboard activation (no pointer gesture first) is a plain click.
    fireEvent.click(screen.getAllByTestId('letter-rail-letter')[1]);
    const section = document.querySelector('[data-letter-section="B"]');
    expect(section?.scrollIntoView).toHaveBeenCalledWith({ block: 'start' });
  });

  it('renders a plain list when not indexed, or when one letter holds everything', () => {
    renderWithProviders(<AudiobookSections books={books} indexed={false} />);
    expect(screen.queryByTestId('letter-rail')).not.toBeInTheDocument();
    expect(screen.getAllByTestId('book-row')).toHaveLength(4);
  });

  it('skips the rail for a one-letter library', () => {
    renderWithProviders(<AudiobookSections books={[book('Anna'), book('Atlas')]} indexed />);
    expect(screen.queryByTestId('letter-rail')).not.toBeInTheDocument();
    expect(screen.getAllByTestId('book-row')).toHaveLength(2);
  });
});
