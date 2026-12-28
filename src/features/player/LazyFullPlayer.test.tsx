import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('./FullPlayer', () => ({
  FullPlayer: ({ open }: { open: boolean }) => (
    <div data-testid="full-player" data-open={String(open)} />
  ),
}));
import { LazyFullPlayer } from './LazyFullPlayer';

describe('LazyFullPlayer', () => {
  it('loads nothing until the mini-player is first expanded', () => {
    render(<LazyFullPlayer open={false} onClose={vi.fn()} />);
    expect(screen.queryByTestId('full-player')).toBeNull();
  });

  it('loads the player on open and keeps it mounted when it closes again', async () => {
    const { rerender } = render(<LazyFullPlayer open={false} onClose={vi.fn()} />);
    rerender(<LazyFullPlayer open onClose={vi.fn()} />);
    expect(await screen.findByTestId('full-player')).toHaveAttribute('data-open', 'true');
    rerender(<LazyFullPlayer open={false} onClose={vi.fn()} />);
    expect(screen.getByTestId('full-player')).toHaveAttribute('data-open', 'false');
  });
});
