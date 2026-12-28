import { screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { LazyFullPlayer } from './LazyFullPlayer';

vi.mock('./FullPlayer', () => ({
  FullPlayer: ({ open }: { open: boolean }) => (
    <div data-testid="full-player-stub" data-open={String(open)} />
  ),
}));

describe('LazyFullPlayer', () => {
  it('mounts the player chunk closed, ready to open', async () => {
    const { rerender } = (await import('@testing-library/react')).render(
      <LazyFullPlayer open={false} onClose={vi.fn()} />,
    );
    await waitFor(() =>
      expect(screen.getByTestId('full-player-stub')).toHaveAttribute('data-open', 'false'),
    );
    rerender(<LazyFullPlayer open onClose={vi.fn()} />);
    expect(screen.getByTestId('full-player-stub')).toHaveAttribute('data-open', 'true');
  });
});
