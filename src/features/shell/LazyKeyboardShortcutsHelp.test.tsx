import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('./KeyboardShortcutsHelp', () => ({
  KeyboardShortcutsHelp: ({ open }: { open: boolean }) => (
    <div data-testid="kbd-help" data-open={String(open)} />
  ),
}));
import { LazyKeyboardShortcutsHelp } from './LazyKeyboardShortcutsHelp';

describe('LazyKeyboardShortcutsHelp', () => {
  it('loads nothing until first opened', () => {
    render(<LazyKeyboardShortcutsHelp open={false} onClose={vi.fn()} />);
    expect(screen.queryByTestId('kbd-help')).toBeNull();
  });

  it('loads the overlay on open and keeps it mounted when it closes again', async () => {
    const { rerender } = render(<LazyKeyboardShortcutsHelp open={false} onClose={vi.fn()} />);
    rerender(<LazyKeyboardShortcutsHelp open onClose={vi.fn()} />);
    expect(await screen.findByTestId('kbd-help')).toHaveAttribute('data-open', 'true');
    rerender(<LazyKeyboardShortcutsHelp open={false} onClose={vi.fn()} />);
    expect(screen.getByTestId('kbd-help')).toHaveAttribute('data-open', 'false');
  });
});
