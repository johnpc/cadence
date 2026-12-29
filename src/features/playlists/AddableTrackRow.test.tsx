import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AddableTrackRow } from './AddableTrackRow';
import type { JellyfinItem } from '../../lib/jellyfinTypes';

const track: JellyfinItem = { Id: 't1', Name: 'Song One', Type: 'Audio', Artists: ['Band'] };

describe('AddableTrackRow', () => {
  it('offers Add for an addable song and reports the tap', async () => {
    const onAdd = vi.fn();
    render(
      <MemoryRouter>
        <AddableTrackRow track={track} onAdd={onAdd} />
      </MemoryRouter>,
    );
    expect(screen.getByText('Song One')).toBeInTheDocument();
    expect(screen.getByText('Band')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Add Song One' }));
    expect(onAdd).toHaveBeenCalledWith(track);
    expect(screen.queryByRole('button', { name: /Dismiss/ })).not.toBeInTheDocument();
  });

  it('shows a disabled check once the song is in the playlist', async () => {
    const onAdd = vi.fn();
    render(
      <MemoryRouter>
        <AddableTrackRow track={track} state="in-playlist" onAdd={onAdd} testId="row" />
      </MemoryRouter>,
    );
    const btn = screen.getByRole('button', { name: 'Song One is in this playlist' });
    expect(btn).toBeDisabled();
    expect(screen.getByTestId('row')).toHaveAttribute('data-state', 'in-playlist');
    await userEvent.click(btn);
    expect(onAdd).not.toHaveBeenCalled();
  });

  it('renders a Dismiss button only when a dismiss handler is given', async () => {
    const onDismiss = vi.fn();
    render(
      <MemoryRouter>
        <AddableTrackRow track={track} onAdd={vi.fn()} onDismiss={onDismiss} testId="rec" />
      </MemoryRouter>,
    );
    await userEvent.click(screen.getByTestId('rec-dismiss'));
    expect(onDismiss).toHaveBeenCalledWith(track);
  });
});
