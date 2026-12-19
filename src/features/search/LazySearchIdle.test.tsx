import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('./SearchIdle', () => ({
  SearchIdle: ({ offline }: { offline: boolean }) => (
    <div data-testid="search-idle" data-offline={String(offline)} />
  ),
}));
import { LazySearchIdle } from './LazySearchIdle';

describe('LazySearchIdle', () => {
  it('renders the idle screen with its props once the chunk resolves', async () => {
    render(<LazySearchIdle recents={[]} onClear={vi.fn()} onRemove={vi.fn()} offline />);
    expect(await screen.findByTestId('search-idle')).toHaveAttribute('data-offline', 'true');
  });
});
