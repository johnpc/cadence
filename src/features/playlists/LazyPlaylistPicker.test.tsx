import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('./PlaylistPicker', () => ({
  PlaylistPicker: ({ open }: { open: boolean }) => (
    <div data-testid="playlist-picker" data-open={String(open)} />
  ),
}));
import { LazyPlaylistPicker } from './LazyPlaylistPicker';

const props = { playlists: [], onPick: vi.fn(), onNew: vi.fn(), onClose: vi.fn() };

describe('LazyPlaylistPicker', () => {
  it('loads nothing until first opened (one per track row must be free)', () => {
    render(<LazyPlaylistPicker open={false} {...props} />);
    expect(screen.queryByTestId('playlist-picker')).toBeNull();
  });

  it('loads the picker on open and keeps it mounted when it closes again', async () => {
    const { rerender } = render(<LazyPlaylistPicker open={false} {...props} />);
    rerender(<LazyPlaylistPicker open {...props} />);
    expect(await screen.findByTestId('playlist-picker')).toHaveAttribute('data-open', 'true');
    rerender(<LazyPlaylistPicker open={false} {...props} />);
    expect(screen.getByTestId('playlist-picker')).toHaveAttribute('data-open', 'false');
  });
});
