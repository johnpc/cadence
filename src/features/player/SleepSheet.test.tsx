import { fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithProviders, stubPlayer } from '../../test/renderWithProviders';
import { SleepSheet } from './SleepSheet';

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
      buttons: { text: string; handler?: () => void; htmlAttributes?: Record<string, string> }[];
    }) =>
      isOpen ? (
        <div role="menu" aria-label={header}>
          {buttons.map((b) => (
            <button key={b.text} onClick={b.handler} {...b.htmlAttributes}>
              {b.text}
            </button>
          ))}
        </div>
      ) : null,
  };
});
const chapters = vi.hoisted(() => ({ list: [] as { name: string; start: number }[] }));
vi.mock('../audiobook/useChapters', () => ({
  useChapters: () => ({ chapters: chapters.list, isLoading: false }),
}));

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-28T22:00:00Z'));
  chapters.list = [];
});
afterEach(() => {
  vi.useRealTimers();
});

describe('SleepSheet', () => {
  it('arms a minute preset from now', () => {
    const armSleep = vi.fn();
    renderWithProviders(<SleepSheet open onClose={vi.fn()} />, {
      player: stubPlayer({ armSleep }),
      progress: { position: 10, duration: 200, phase: 'known' },
    });
    expect(screen.getByRole('menu')).toHaveAccessibleName('Sleep timer');
    fireEvent.click(screen.getByTestId('sleep-minutes-30'));
    expect(armSleep).toHaveBeenCalledWith({ kind: 'minutes', endsAt: Date.now() + 30 * 60_000 });
  });

  it('End of chapter arms the current chapter end at the playback speed', () => {
    const armSleep = vi.fn();
    chapters.list = [
      { name: 'One', start: 0 },
      { name: 'Two', start: 100 },
    ];
    renderWithProviders(<SleepSheet open onClose={vi.fn()} />, {
      player: stubPlayer({
        armSleep,
        rate: 2,
        current: { Id: 'b', Name: 'Book', Type: 'AudioBook' },
      }),
      progress: { position: 40, duration: 300, phase: 'known' },
    });
    fireEvent.click(screen.getByTestId('sleep-chapter'));
    expect(screen.getByTestId('sleep-chapter')).toHaveTextContent('End of chapter');
    expect(armSleep).toHaveBeenCalledWith({ kind: 'chapter', endsAt: Date.now() + 30_000 });
  });

  it('a song offers End of track to its end; running timers get +15 and Turn off', () => {
    const armSleep = vi.fn();
    const extendSleep = vi.fn();
    renderWithProviders(<SleepSheet open onClose={vi.fn()} />, {
      player: stubPlayer({
        armSleep,
        extendSleep,
        current: { Id: 's', Name: 'Song', Type: 'Audio' },
        sleep: { kind: 'minutes', endsAt: Date.now() + 90_000 },
      }),
      progress: { position: 30, duration: 90, phase: 'known' },
    });
    expect(screen.getByRole('menu')).toHaveAccessibleName('Sleep in 1:30');
    expect(screen.getByTestId('sleep-chapter')).toHaveTextContent('End of track');
    fireEvent.click(screen.getByTestId('sleep-extend'));
    expect(extendSleep).toHaveBeenCalledWith(15);
    fireEvent.click(screen.getByTestId('sleep-off'));
    expect(armSleep).toHaveBeenCalledWith({ kind: 'off' });
    fireEvent.click(screen.getByTestId('sleep-chapter'));
    expect(armSleep).toHaveBeenLastCalledWith({ kind: 'chapter', endsAt: Date.now() + 60_000 });
  });
});
