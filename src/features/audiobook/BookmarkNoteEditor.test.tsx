import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@ionic/react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@ionic/react')>();
  return {
    ...actual,
    IonModal: ({ isOpen, children }: { isOpen: boolean; children: ReactNode }) =>
      isOpen ? <div>{children}</div> : null,
    IonButton: ({
      children,
      onClick,
      type,
      disabled,
      ...rest
    }: {
      children: ReactNode;
      onClick?: () => void;
      type?: 'button' | 'submit';
      disabled?: boolean;
      'data-testid'?: string;
    }) => (
      <button
        type={type ?? 'button'}
        onClick={onClick}
        disabled={disabled}
        data-testid={rest['data-testid']}
      >
        {children}
      </button>
    ),
  };
});
const setNote = vi.fn();
vi.mock('./useBookBookmarks', () => ({
  useBookmarkMutations: () => ({ setNote, add: vi.fn(), remove: vi.fn() }),
}));
const toast = vi.fn();
vi.mock('../toast/useToast', () => ({ useToast: () => toast }));

import { BookmarkNoteEditor } from './BookmarkNoteEditor';

const edit = {
  bookId: 'b',
  bookmark: {
    Id: 'x',
    ItemId: 'b',
    PartId: 'p',
    PositionSeconds: 42,
    GlobalSeconds: 5025,
    Chapter: 'Chapter 4',
    Note: null,
    CreatedAt: '',
  },
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe('BookmarkNoteEditor', () => {
  it('shows where the bookmark is, saves the note and closes', async () => {
    setNote.mockResolvedValue(true);
    const onClose = vi.fn();
    render(<BookmarkNoteEditor edit={edit} onClose={onClose} />);
    expect(screen.getByTestId('bookmark-note-where')).toHaveTextContent('1:23:45 · Chapter 4');
    expect(screen.getByText('Add a note')).toBeInTheDocument();
    await userEvent.type(screen.getByTestId('bookmark-note-text'), 'the twist');
    await userEvent.click(screen.getByTestId('bookmark-note-save'));
    expect(setNote).toHaveBeenCalledWith('x', 'the twist');
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(toast).toHaveBeenCalledWith('Note saved');
  });

  it('keeps the sheet and the text when the save fails', async () => {
    setNote.mockResolvedValue(false);
    const onClose = vi.fn();
    render(<BookmarkNoteEditor edit={edit} onClose={onClose} />);
    await userEvent.type(screen.getByTestId('bookmark-note-text'), 'precious');
    await userEvent.click(screen.getByTestId('bookmark-note-save'));
    await waitFor(() => expect(setNote).toHaveBeenCalled());
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByTestId('bookmark-note-text')).toHaveValue('precious');
    expect(toast).not.toHaveBeenCalled();
  });

  it('edits an existing note, says "Note removed" when cleared, and cancels', async () => {
    setNote.mockResolvedValue(true);
    const onClose = vi.fn();
    render(
      <BookmarkNoteEditor
        edit={{ ...edit, bookmark: { ...edit.bookmark, Note: 'old' } }}
        onClose={onClose}
      />,
    );
    expect(screen.getByText('Edit note')).toBeInTheDocument();
    expect(screen.getByTestId('bookmark-note-text')).toHaveValue('old');
    await userEvent.clear(screen.getByTestId('bookmark-note-text'));
    await userEvent.click(screen.getByTestId('bookmark-note-save'));
    await waitFor(() => expect(toast).toHaveBeenCalledWith('Note removed'));
    await userEvent.click(screen.getByTestId('bookmark-note-cancel'));
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});
