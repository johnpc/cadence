// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { bookmarkEditorStore } from './bookmarkEditorStore';

describe('bookmarkEditorStore', () => {
  it('starts closed and holds one edit at a time', () => {
    expect(bookmarkEditorStore.get()).toBeNull();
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
    bookmarkEditorStore.set({ bookId: 'b', bookmark });
    expect(bookmarkEditorStore.get()?.bookmark.Id).toBe('x');
    bookmarkEditorStore.set(null);
    expect(bookmarkEditorStore.get()).toBeNull();
  });
});
