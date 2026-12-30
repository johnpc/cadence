import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';

// jsdom can't run Ionic's overlay/searchbar delegates: render the modal's
// children inline and the searchbar as a plain input.
vi.mock('@ionic/react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@ionic/react')>();
  return {
    ...actual,
    IonModal: ({ isOpen, children }: { isOpen: boolean; children: ReactNode }) =>
      isOpen ? <div>{children}</div> : null,
    IonSearchbar: ({
      value,
      onIonInput,
      'data-testid': testId,
    }: {
      value: string;
      onIonInput: (e: { detail: { value: string } }) => void;
      'data-testid': string;
    }) => (
      <input
        data-testid={testId}
        value={value}
        onChange={(e) => onIonInput({ detail: { value: e.target.value } })}
      />
    ),
  };
});

import { PlaylistPicker } from './PlaylistPicker';
import type { JellyfinItem } from '../../lib/jellyfinTypes';

const playlists: JellyfinItem[] = [
  { Id: 'a', Name: 'Road Trip', Type: 'Playlist', ChildCount: 12 },
  { Id: 'b', Name: 'Chill', Type: 'Playlist', ChildCount: 1, UserData: { IsFavorite: true } },
  { Id: 'c', Name: 'Gym Mix', Type: 'Playlist' },
];

function renderPicker(over: Partial<Parameters<typeof PlaylistPicker>[0]> = {}) {
  const props = {
    open: true,
    playlists,
    onPick: vi.fn(),
    onNew: vi.fn(),
    onClose: vi.fn(),
    ...over,
  };
  render(<PlaylistPicker {...props} />);
  return props;
}

afterEach(() => {
  localStorage.clear();
});

describe('PlaylistPicker', () => {
  it('lists New playlist first, then every playlist (favourites first) with song counts', () => {
    renderPicker();
    const rows = screen
      .getAllByRole('button')
      .map((b) => b.getAttribute('aria-label') ?? b.textContent);
    expect(rows.slice(1)).toEqual(['New playlist', 'Chill', 'Road Trip', 'Gym Mix']);
    expect(screen.getByText('12 songs')).toBeInTheDocument();
    expect(screen.getByText('1 song')).toBeInTheDocument();
  });

  it('picking a playlist reports it and closes', async () => {
    const p = renderPicker();
    await userEvent.click(screen.getByRole('button', { name: 'Road Trip' }));
    expect(p.onPick).toHaveBeenCalledWith(playlists[0]);
    expect(p.onClose).toHaveBeenCalled();
  });

  it('typing narrows the list; a name that matches nothing becomes "Create “name”"', async () => {
    const p = renderPicker();
    await userEvent.type(screen.getByTestId('playlist-picker-search'), 'gym');
    expect(screen.getAllByTestId('playlist-picker-row')).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Gym Mix' })).toBeInTheDocument();
    await userEvent.clear(screen.getByTestId('playlist-picker-search'));
    await userEvent.type(screen.getByTestId('playlist-picker-search'), 'Summer 2027');
    expect(screen.queryAllByTestId('playlist-picker-row')).toHaveLength(0);
    expect(screen.getByTestId('playlist-picker-empty')).toHaveTextContent('Summer 2027');
    await userEvent.click(screen.getByText('Create “Summer 2027”'));
    expect(p.onNew).toHaveBeenCalledWith('Summer 2027');
    expect(p.onClose).toHaveBeenCalled();
  });

  it('New playlist with no typed name opens the name prompt (onNew without a name)', async () => {
    const p = renderPicker();
    await userEvent.click(screen.getByTestId('playlist-picker-new'));
    expect(p.onNew).toHaveBeenCalledWith(undefined);
  });

  it('Close dismisses without picking', async () => {
    const p = renderPicker();
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(p.onClose).toHaveBeenCalled();
    expect(p.onPick).not.toHaveBeenCalled();
  });

  it('renders nothing while closed', () => {
    renderPicker({ open: false });
    expect(screen.queryByTestId('playlist-picker')).toBeNull();
  });
});
