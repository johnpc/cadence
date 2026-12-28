import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Render the overlays' buttons inline (jsdom can't run Ionic's overlay).
vi.mock('@ionic/react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@ionic/react')>();
  const Overlay = ({
    isOpen,
    header,
    buttons,
  }: {
    isOpen: boolean;
    header?: string;
    buttons: { text: string; handler?: () => void }[];
  }) =>
    isOpen ? (
      <div role="menu" aria-label={header}>
        {buttons.map((b) => (
          <button key={b.text} onClick={b.handler}>
            {b.text}
          </button>
        ))}
      </div>
    ) : null;
  return { ...actual, IonActionSheet: Overlay, IonAlert: Overlay };
});
const toast = vi.fn();
vi.mock('../toast/useToast', () => ({ useToast: () => toast }));
const remove = vi.fn();
let list: BookmarkRecord[] = [];
vi.mock('./useBookBookmarks', () => ({
  useBookBookmarksEnabled: () => window.__CADENCE_CONFIG__?.bookBookmarks === true,
  useBookBookmarks: () => list,
  useBookmarkMutations: () => ({ remove, add: vi.fn(), setNote: vi.fn() }),
}));

import type { BookmarkRecord } from './bookBookmarksApi';
import { BookBookmarks } from './BookBookmarks';
import { bookmarkEditorStore } from './bookmarkEditorStore';
import type { Book } from './groupBooks';
import type { JellyfinItem } from '../../lib/jellyfinTypes';
import { renderWithProviders, stubPlayer } from '../../test/renderWithProviders';

const part = (id: string) =>
  ({ Id: id, Name: 'Harbor Winds', Type: 'AudioBook', AlbumArtist: 'Mara Quill' }) as JellyfinItem;
const book: Book = {
  id: 'p1',
  title: 'Harbor Winds',
  book: part('p1'),
  parts: [part('p1'), part('p2')],
};
const rec = (over: Partial<BookmarkRecord>): BookmarkRecord => ({
  Id: 'a',
  ItemId: 'p1',
  PartId: 'p1',
  PositionSeconds: 42,
  GlobalSeconds: 42,
  Chapter: 'Part 1 of 2',
  Note: null,
  CreatedAt: '',
  ...over,
});

beforeEach(() => {
  vi.clearAllMocks();
  window.__CADENCE_CONFIG__ = { bookBookmarks: true };
  list = [
    rec({ Id: 'a' }),
    rec({ Id: 'b', PartId: 'p2', GlobalSeconds: 300, Chapter: 'Part 2 of 2', Note: 'the twist' }),
  ];
  bookmarkEditorStore.set(null);
});
afterEach(() => {
  delete window.__CADENCE_CONFIG__;
});

describe('BookBookmarks', () => {
  it('renders nothing without the plugin or without bookmarks', () => {
    list = [];
    renderWithProviders(<BookBookmarks book={book} />);
    expect(screen.queryByTestId('book-bookmarks')).toBeNull();
    list = [rec({})];
    window.__CADENCE_CONFIG__ = {};
    renderWithProviders(<BookBookmarks book={book} />);
    expect(screen.queryByTestId('book-bookmarks')).toBeNull();
  });

  it('lists each bookmark with its moment, chapter and note', () => {
    renderWithProviders(<BookBookmarks book={book} />);
    const rows = screen.getAllByTestId('bookmark-row');
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent('0:42');
    expect(rows[0]).toHaveTextContent('Part 1 of 2');
    expect(rows[0]).toHaveTextContent('No note');
    expect(rows[1]).toHaveTextContent('5:00');
    expect(screen.getByTestId('bookmark-row-note')).toHaveTextContent('the twist');
  });

  it('tapping a bookmark seeks when its part is playing, else jumps to that part', async () => {
    const seek = vi.fn();
    const jumpTo = vi.fn();
    renderWithProviders(<BookBookmarks book={book} />, {
      player: stubPlayer({ current: part('p1'), queue: book.parts, seek, jumpTo }),
    });
    const jumps = screen.getAllByTestId('bookmark-row-jump');
    await userEvent.click(jumps[0]);
    expect(seek).toHaveBeenCalledWith(42);
    await userEvent.click(jumps[1]);
    expect(jumpTo).toHaveBeenCalledWith(1);
  });

  it('a row\u2019s menu edits the note or deletes after a confirm', async () => {
    renderWithProviders(<BookBookmarks book={book} />);
    await userEvent.click(screen.getAllByTestId('bookmark-row-more')[1]);
    expect(screen.getByRole('menu', { name: '5:00' })).toBeInTheDocument();
    await userEvent.click(screen.getByText('Edit note'));
    expect(bookmarkEditorStore.get()?.bookmark.Id).toBe('b');

    await userEvent.click(screen.getAllByTestId('bookmark-row-more')[0]);
    await userEvent.click(screen.getByText('Delete bookmark'));
    expect(remove).not.toHaveBeenCalled();
    expect(screen.getByRole('menu', { name: 'Delete bookmark?' })).toBeInTheDocument();
    await userEvent.click(screen.getByText('Delete'));
    expect(remove).toHaveBeenCalledWith('a');
  });

  it('copies the whole list as text from the section menu', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    renderWithProviders(<BookBookmarks book={book} />);
    await userEvent.click(screen.getByTestId('bookmarks-more'));
    await userEvent.click(screen.getByText('Copy bookmarks as text'));
    expect(writeText).toHaveBeenCalledWith(
      'Harbor Winds — Mara Quill\n0:42 · Part 1 of 2\n5:00 · Part 2 of 2 — the twist',
    );
    await vi.waitFor(() => expect(toast).toHaveBeenCalledWith('Bookmarks copied'));
  });
});
