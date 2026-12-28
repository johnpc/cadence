import { act, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('./BookmarkNoteEditor', () => ({
  BookmarkNoteEditor: ({
    edit,
    onClose,
  }: {
    edit: { bookmark: { Id: string } };
    onClose: () => void;
  }) => (
    <button data-testid="bookmark-note-editor" onClick={onClose}>
      {edit.bookmark.Id}
    </button>
  ),
}));
import { bookmarkEditorStore } from './bookmarkEditorStore';
import { LazyBookmarkEditorHost } from './LazyBookmarkEditorHost';

const bookmark = {
  Id: 'x',
  ItemId: 'b',
  PartId: 'p',
  PositionSeconds: 1,
  GlobalSeconds: 1,
  Chapter: null,
  Note: null,
  CreatedAt: '',
};

describe('LazyBookmarkEditorHost', () => {
  it('renders nothing until an edit is requested, then the editor, and clears on close', async () => {
    bookmarkEditorStore.set(null);
    render(<LazyBookmarkEditorHost />);
    expect(screen.queryByTestId('bookmark-note-editor')).toBeNull();
    act(() => bookmarkEditorStore.set({ bookId: 'b', bookmark }));
    expect(await screen.findByTestId('bookmark-note-editor')).toHaveTextContent('x');
    act(() => screen.getByTestId('bookmark-note-editor').click());
    expect(bookmarkEditorStore.get()).toBeNull();
    expect(screen.queryByTestId('bookmark-note-editor')).toBeNull();
  });
});
