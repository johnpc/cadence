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

describe('PlayerChunkBoundary', () => {
  const Boom = () => {
    throw new Error('chunk failed');
  };
  it('renders nothing when the player chunk fails, and tries again on the next open', async () => {
    const { PlayerChunkBoundary } = await import('./LazyFullPlayer');
    const { render } = await import('@testing-library/react');
    const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    let fail = true;
    const Child = () => (fail ? <Boom /> : <div data-testid="player-ok" />);
    const { rerender, container } = render(
      <PlayerChunkBoundary open={false}>
        <Child />
      </PlayerChunkBoundary>,
    );
    expect(container).toBeEmptyDOMElement();
    fail = false;
    rerender(
      <PlayerChunkBoundary open>
        <Child />
      </PlayerChunkBoundary>,
    );
    expect(screen.getByTestId('player-ok')).toBeInTheDocument();
    spy.mockRestore();
  });
});
