import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithProviders, stubPlayer } from '../../test/renderWithProviders';
import { SleepButton } from './SleepButton';

vi.mock('./LazySleepSheet', () => ({
  LazySleepSheet: ({ open }: { open: boolean }) =>
    open ? <div data-testid="sleep-sheet-stub">sheet</div> : null,
}));

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.setSystemTime(new Date('2026-12-28T22:00:00Z'));
});
afterEach(() => {
  vi.useRealTimers();
});

describe('SleepButton', () => {
  it('is a bare moon when off, and opens the sheet', async () => {
    renderWithProviders(<SleepButton />, { player: stubPlayer() });
    const btn = screen.getByTestId('sleep-button');
    expect(btn).toHaveAccessibleName('Sleep timer');
    expect(btn).toHaveAttribute('data-sleep', 'off');
    expect(screen.queryByTestId('sleep-remaining')).toBeNull();
    await userEvent.setup({ advanceTimers: vi.advanceTimersByTime }).click(btn);
    expect(screen.getByTestId('sleep-sheet-stub')).toBeInTheDocument();
    expect(btn).toHaveAttribute('aria-expanded', 'true');
  });

  it('shows the live countdown while a timer runs', () => {
    renderWithProviders(<SleepButton />, {
      player: stubPlayer({ sleep: { kind: 'minutes', endsAt: Date.now() + 125_000 } }),
    });
    expect(screen.getByTestId('sleep-remaining')).toHaveTextContent('2:05');
    expect(screen.getByTestId('sleep-button')).toHaveAccessibleName('Sleep in 2:05');
    act(() => vi.advanceTimersByTime(2_000));
    expect(screen.getByTestId('sleep-remaining')).toHaveTextContent('2:03');
  });
});
