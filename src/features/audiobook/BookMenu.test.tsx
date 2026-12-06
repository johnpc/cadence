import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { BookMenu } from './BookMenu';
import type { BookMenuActions } from './bookMenuButtons';

// Render the action sheet's buttons inline (jsdom can't run Ionic's overlay).
vi.mock('@ionic/react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@ionic/react')>();
  return {
    ...actual,
    IonActionSheet: ({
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
      ) : null,
  };
});

const actions = (): BookMenuActions => ({
  play: vi.fn(),
  started: false,
  toggleWanted: vi.fn(),
  wanted: false,
  toggleFinished: vi.fn(),
  finished: true,
  toggleDownload: vi.fn(),
  downloadState: 'none',
  share: vi.fn(),
});

describe('BookMenu', () => {
  it('opens a sheet named for the book and runs the chosen action', async () => {
    const a = actions();
    const outer = vi.fn();
    render(
      <div onClick={outer}>
        <BookMenu title="Dune" actions={a} />
      </div>,
    );
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    await userEvent.click(screen.getByTestId('book-row-more'));
    expect(outer).not.toHaveBeenCalled(); // the row's own tap handler stays quiet
    expect(screen.getByRole('menu', { name: 'Dune' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Mark as unfinished' }));
    expect(a.toggleFinished).toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Add to Want to read' }));
    expect(a.toggleWanted).toHaveBeenCalled();
  });
});
