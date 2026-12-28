import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { BookMenu } from './BookMenu';
import type { BookMenuActions } from './bookMenuButtons';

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

const actions = (): BookMenuActions => ({
  play: vi.fn(),
  started: false,
  toggleWanted: vi.fn(),
  wanted: false,
  toggleFinished: vi.fn(),
  finished: true,
  clearProgress: null,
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

  it('asks before clearing progress', async () => {
    const clearProgress = vi.fn();
    render(<BookMenu title="Dune" actions={{ ...actions(), clearProgress }} />);
    await userEvent.click(screen.getByTestId('book-row-more'));
    await userEvent.click(screen.getByRole('button', { name: 'Clear progress' }));
    expect(clearProgress).not.toHaveBeenCalled();
    expect(screen.getByRole('menu', { name: 'Clear progress?' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Clear' }));
    expect(clearProgress).toHaveBeenCalledOnce();
  });
});
