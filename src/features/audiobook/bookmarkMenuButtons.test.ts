// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { bookmarkMenuButtons } from './bookmarkMenuButtons';

describe('bookmarkMenuButtons', () => {
  it('offers jump, add-note and a destructive delete, then cancel', () => {
    const a = { hasNote: false, jump: vi.fn(), editNote: vi.fn(), remove: vi.fn() };
    const buttons = bookmarkMenuButtons(a);
    expect(buttons.map((b) => b.text)).toEqual([
      'Go to bookmark',
      'Add note',
      'Delete bookmark',
      'Cancel',
    ]);
    expect(buttons[2].role).toBe('destructive');
    expect(buttons[3].role).toBe('cancel');
    buttons[0].handler?.();
    buttons[1].handler?.();
    buttons[2].handler?.();
    expect(a.jump).toHaveBeenCalledOnce();
    expect(a.editNote).toHaveBeenCalledOnce();
    expect(a.remove).toHaveBeenCalledOnce();
  });

  it('says "Edit note" once there is one', () => {
    const a = { hasNote: true, jump: vi.fn(), editNote: vi.fn(), remove: vi.fn() };
    expect(bookmarkMenuButtons(a)[1].text).toBe('Edit note');
  });
});
