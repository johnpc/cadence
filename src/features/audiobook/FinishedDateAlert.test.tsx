import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const setDay = vi.fn();
const handlerResults: (boolean | void)[] = [];
vi.mock('./useFinishedDate', () => ({ useFinishedDate: () => ({ setDay }) }));

// IonAlert doesn't render in jsdom: show its inputs' seed values and buttons inline.
vi.mock('@ionic/react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@ionic/react')>();
  return {
    ...actual,
    IonAlert: ({
      isOpen,
      header,
      subHeader,
      inputs,
      buttons,
    }: {
      isOpen: boolean;
      header: string;
      subHeader: string;
      inputs: { name: string; value: string; max: string }[];
      buttons: { text: string; handler?: (d: { day?: string }) => boolean | void }[];
    }) =>
      isOpen ? (
        <div role="dialog" aria-label={header}>
          <p>{subHeader}</p>
          {inputs.map((i) => (
            <input key={i.name} data-testid="seed" defaultValue={i.value} max={i.max} />
          ))}
          {buttons.map((b) => (
            <button
              key={b.text}
              onClick={() => {
                // Ionic keeps the alert open when a handler returns false.
                handlerResults.push(b.handler?.({ day: '2026-12-01' }));
              }}
            >
              {b.text}
            </button>
          ))}
        </div>
      ) : null,
  };
});

import { FinishedDateAlert } from './FinishedDateAlert';
import { localToday } from './finishedDate';
import { renderWithProviders } from '../../test/renderWithProviders';
import type { Book } from './groupBooks';
import type { JellyfinItem } from '../../lib/jellyfinTypes';

const part = {
  Id: 'a',
  Name: 'Dune',
  Type: 'AudioBook',
  UserData: { Played: true, LastPlayedDate: '2026-11-20T12:00:00.000Z' },
} as JellyfinItem;
const book: Book = { id: 'a', title: 'Dune', book: part, parts: [part] };

describe('FinishedDateAlert', () => {
  beforeEach(() => {
    setDay.mockReset();
    handlerResults.length = 0;
  });

  it('asks for the day, seeded with the current finish date and capped at today', () => {
    renderWithProviders(<FinishedDateAlert book={book} onClose={vi.fn()} />);
    expect(screen.getByRole('dialog', { name: 'Finished on' })).toBeInTheDocument();
    expect(screen.getByText('Dune')).toBeInTheDocument();
    const seed = screen.getByTestId('seed');
    expect(seed).toHaveValue('2026-11-20');
    expect(seed).toHaveAttribute('max', localToday());
  });

  it('saves the picked day and lets the alert close', async () => {
    setDay.mockReturnValue('saved');
    renderWithProviders(<FinishedDateAlert book={book} onClose={vi.fn()} />);
    await userEvent.click(screen.getByText('Save'));
    expect(setDay).toHaveBeenCalledWith('2026-12-01');
    expect(handlerResults).toEqual([true]);
  });

  it('keeps the alert open when the day is refused', async () => {
    setDay.mockReturnValue('rejected');
    renderWithProviders(<FinishedDateAlert book={book} onClose={vi.fn()} />);
    await userEvent.click(screen.getByText('Save'));
    expect(handlerResults).toEqual([false]);
  });
});
