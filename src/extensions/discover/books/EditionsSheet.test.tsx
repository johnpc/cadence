import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { BookEdition, BookGrabStatus } from './bookDiscoverTypes';
import { M4B, MP3, SALT_ROAD } from './testBooks';

vi.mock('@ionic/react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@ionic/react')>();
  return {
    ...actual,
    IonModal: ({
      isOpen,
      children,
      initialBreakpoint,
    }: {
      isOpen: boolean;
      children: ReactNode;
      initialBreakpoint?: number;
    }) =>
      isOpen ? (
        <div data-testid="modal" data-breakpoint={initialBreakpoint}>
          {children}
        </div>
      ) : null,
  };
});
vi.mock('../../../features/shell/useEffectiveOffline', () => ({
  useEffectiveOffline: () => false,
}));
const state = vi.hoisted(() => ({
  editions: {
    data: undefined as { Editions: BookEdition[]; Error: string | null } | undefined,
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  },
  status: { data: undefined as BookGrabStatus | undefined },
  phone: false,
}));
vi.mock('./bookDiscoverQueries', () => ({
  useEditions: () => state.editions,
  useBookGrabStatus: () => state.status,
}));
vi.mock('../../../lib/sheetLayout', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../lib/sheetLayout')>();
  return { ...actual, isPhoneViewport: () => state.phone };
});
import { EditionsSheet } from './EditionsSheet';

afterEach(() => {
  vi.clearAllMocks();
  state.editions = { data: undefined, isLoading: false, isError: false, refetch: vi.fn() };
  state.status = { data: undefined };
  state.phone = false;
});

const sheet = (grab: Parameters<typeof EditionsSheet>[0]['grab'] = { kind: 'idle' }) => {
  const onPick = vi.fn();
  const onClose = vi.fn();
  render(<EditionsSheet book={SALT_ROAD} grab={grab} onPick={onPick} onClose={onClose} />);
  return { onPick, onClose };
};

describe('EditionsSheet', () => {
  it('is closed without a book', () => {
    render(
      <EditionsSheet book={null} grab={{ kind: 'idle' }} onPick={vi.fn()} onClose={vi.fn()} />,
    );
    expect(screen.queryByTestId('editions-sheet')).toBeNull();
  });

  it('lists editions best match first; a tap picks one; the close button closes', () => {
    state.editions.data = { Editions: [M4B, MP3], Error: null };
    const { onPick, onClose } = sheet();
    expect(screen.getByTestId('editions-title')).toHaveTextContent('Add The Salt Road to Cadence');
    expect(
      screen.getByText('Editions via BookGrab — pick one and it downloads into the Books library.'),
    ).toBeInTheDocument();
    const rows = screen.getAllByTestId('edition-row');
    expect(rows).toHaveLength(2);
    expect(rows[0].querySelector('[data-testid="edition-label"]')).toHaveTextContent(
      'm4b · Ines Varga · 11h 20m · 320 MB · 42 seeders',
    );
    expect(rows[0].querySelector('[data-testid="edition-best"]')).toHaveTextContent('Best match');
    expect(rows[1].querySelector('[data-testid="edition-best"]')).toBeNull();
    fireEvent.click(screen.getAllByTestId('edition-pick')[1]);
    expect(onPick).toHaveBeenCalledWith(MP3);
    fireEvent.click(screen.getByLabelText('Close'));
    expect(onClose).toHaveBeenCalledOnce();
    expect(screen.getByTestId('modal')).not.toHaveAttribute('data-breakpoint');
  });

  it('is a bottom sheet on a phone', () => {
    state.phone = true;
    state.editions.data = { Editions: [M4B], Error: null };
    sheet();
    expect(screen.getByTestId('modal')).toHaveAttribute('data-breakpoint', '1');
  });

  it('shows BookGrab’s error verbatim in red with Try again instead of rows', () => {
    state.editions.data = {
      Editions: [],
      Error: 'BookGrab’s MyAnonamouse session isn’t valid — refresh the session cookie',
    };
    sheet();
    expect(screen.getByTestId('editions-error')).toHaveTextContent(
      'BookGrab’s MyAnonamouse session isn’t valid — refresh the session cookie',
    );
    expect(screen.queryByTestId('edition-row')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(state.editions.refetch).toHaveBeenCalledOnce();
  });

  it('says when no edition exists, and offers Retry on a server error', () => {
    state.editions.data = { Editions: [], Error: null };
    const first = render(
      <EditionsSheet book={SALT_ROAD} grab={{ kind: 'idle' }} onPick={vi.fn()} onClose={vi.fn()} />,
    );
    expect(
      screen.getByText('No audiobook editions found on MyAnonamouse for this title'),
    ).toBeInTheDocument();
    first.unmount();
    state.editions = { data: undefined, isLoading: false, isError: true, refetch: vi.fn() };
    sheet();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(state.editions.refetch).toHaveBeenCalledOnce();
  });

  it('while a row’s grab runs every row is held; a refused one reads Failed with the reason', () => {
    state.editions.data = { Editions: [M4B, MP3], Error: null };
    const busy = render(
      <EditionsSheet
        book={SALT_ROAD}
        grab={{ kind: 'busy', editionId: 'e1' }}
        onPick={vi.fn()}
        onClose={vi.fn()}
      />,
    );
    expect(screen.getByText('Adding…')).toBeInTheDocument();
    for (const b of screen.getAllByTestId('edition-pick')) expect(b).toBeDisabled();
    busy.unmount();
    const { onPick } = sheet({
      kind: 'failed',
      editionId: 'e1',
      message: 'BookGrab isn’t reachable right now',
    });
    const rows = screen.getAllByTestId('edition-row');
    expect(rows[0]).toHaveAttribute('data-failed', 'true');
    expect(rows[0].querySelector('[data-testid="edition-failed"]')).toHaveTextContent('Failed');
    expect(rows[0].querySelector('[data-testid="edition-best"]')).toBeNull();
    expect(screen.getByTestId('edition-error')).toHaveTextContent(
      'BookGrab isn’t reachable right now',
    );
    expect(rows[1]).toHaveAttribute('data-failed', 'false');
    fireEvent.click(screen.getByTestId('edition-retry'));
    expect(onPick).toHaveBeenCalledWith(M4B);
  });

  it('repeats the BookGrab banner inside the sheet when it is unwell', () => {
    state.status.data = { State: 'Unreachable', Message: 'BookGrab isn’t reachable', Hint: null };
    state.editions.data = { Editions: [M4B], Error: null };
    sheet();
    expect(screen.getByTestId('editions-banner')).toHaveTextContent(
      'Book downloads aren’t working right now — BookGrab isn’t reachable.',
    );
  });
});
