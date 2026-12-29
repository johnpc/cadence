import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../lib/jellyfinPlaylists', () => ({
  createPlaylist: vi.fn(),
  createPlaylistWithItems: vi.fn(),
  getPlaylistItems: vi.fn(),
}));

// Render IonAlert's buttons inline so the Create handler runs in jsdom.
vi.mock('@ionic/react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@ionic/react')>();
  return {
    ...actual,
    IonAlert: ({
      isOpen,
      buttons,
    }: {
      isOpen: boolean;
      buttons: { text: string; handler?: (d: { name?: string }) => void }[];
    }) =>
      isOpen ? (
        <div>
          {buttons.map((b) => (
            <button key={b.text} onClick={() => b.handler?.({ name: 'Road Trip' })}>
              {b.text}
            </button>
          ))}
        </div>
      ) : null,
  };
});

import { NewPlaylistAlert } from './NewPlaylistAlert';
import { createPlaylistWithItems } from '../../lib/jellyfinPlaylists';
import { ToastContext, type ToastAction } from '../toast/ToastContext';

function renderAlert(onNavigate = vi.fn()) {
  const toast = vi.fn();
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <ToastContext.Provider value={toast}>
        <MemoryRouter initialEntries={['/search']}>
          <NewPlaylistAlert open onClose={vi.fn()} itemId="t1" onNavigate={onNavigate} />
          <Route path="/playlist/:id" render={({ match }) => <p>opened {match.params.id}</p>} />
        </MemoryRouter>
      </ToastContext.Provider>
    </QueryClientProvider>,
  );
  return { toast, onNavigate };
}

afterEach(() => {
  vi.resetAllMocks();
  localStorage.clear();
});

describe('NewPlaylistAlert', () => {
  it('creates the playlist seeded with the track and toasts with a View button', async () => {
    vi.mocked(createPlaylistWithItems).mockResolvedValue('np1');
    const { toast } = renderAlert();
    await userEvent.click(screen.getByText('Create'));
    await waitFor(() => expect(createPlaylistWithItems).toHaveBeenCalledWith('Road Trip', ['t1']));
    await waitFor(() =>
      expect(toast).toHaveBeenCalledWith(
        'Created "Road Trip"',
        expect.objectContaining({ label: 'View' }),
      ),
    );
  });

  it('View opens the new playlist and tells the host to close (full player)', async () => {
    vi.mocked(createPlaylistWithItems).mockResolvedValue('np1');
    const { toast, onNavigate } = renderAlert();
    await userEvent.click(screen.getByText('Create'));
    await waitFor(() => expect(toast).toHaveBeenCalled());
    const action = toast.mock.calls[0][1] as ToastAction;
    act(() => action.onPress());
    expect(await screen.findByText('opened np1')).toBeInTheDocument();
    expect(onNavigate).toHaveBeenCalled();
  });

  it('toasts a failure (no View) when creation fails', async () => {
    vi.mocked(createPlaylistWithItems).mockRejectedValue(new Error('401'));
    const { toast } = renderAlert();
    await userEvent.click(screen.getByText('Create'));
    await waitFor(() => expect(toast).toHaveBeenCalledWith("Couldn't create the playlist"));
  });
});
