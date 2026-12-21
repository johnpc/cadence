import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../lib/reachabilityProbe', () => ({ probeServer: vi.fn(() => Promise.resolve(true)) }));
import { probeServer } from '../../lib/reachabilityProbe';
import { markUnreachable, __resetReachability } from '../../lib/reachabilityStore';
import { OfflineHero } from './OfflineHero';
import { renderWithProviders, stubPlayer } from '../../test/renderWithProviders';
import { readForceOffline, writeForceOffline } from '../settings/forceOfflineStore';
import { getPlayContext } from '../player/playContext';
import type { OfflineLibrary } from './offlineLibraryData';
import type { JellyfinItem } from '../../lib/jellyfinTypes';

const songs = [
  { Id: 'a', Name: 'A', Type: 'Audio' },
  { Id: 'b', Name: 'B', Type: 'Audio' },
] as JellyfinItem[];
const lib = (over: Partial<OfflineLibrary>): OfflineLibrary => ({
  songs: [],
  albums: [],
  artists: [],
  audiobooks: [],
  playlists: [],
  ...over,
});

afterEach(() => {
  localStorage.clear();
  __resetReachability();
  vi.clearAllMocks();
});

describe('OfflineHero', () => {
  it('sums up what is on the device', () => {
    renderWithProviders(<OfflineHero lib={lib({ songs })} />);
    expect(screen.getByTestId('offline-summary')).toHaveTextContent('2 songs on this device.');
  });

  it('explains how to get content when nothing is downloaded, with no shuffle', () => {
    renderWithProviders(<OfflineHero lib={lib({})} />);
    expect(screen.getByTestId('offline-summary')).toHaveTextContent(/Nothing on this device yet/);
    expect(screen.queryByTestId('offline-shuffle-all')).not.toBeInTheDocument();
  });

  it('Shuffle all plays every downloaded song shuffled, from the Downloads context', async () => {
    const player = stubPlayer();
    renderWithProviders(<OfflineHero lib={lib({ songs })} />, { player });
    await userEvent.click(screen.getByTestId('offline-shuffle-all'));
    expect(player.playShuffled).toHaveBeenCalledWith(songs);
    expect(getPlayContext()?.label).toBe('Downloads');
  });

  it('Go online turns Offline mode off', async () => {
    writeForceOffline(true);
    renderWithProviders(<OfflineHero lib={lib({ songs })} />);
    expect(screen.getByTestId('offline-hero')).toHaveTextContent('Offline mode');
    await userEvent.click(screen.getByTestId('offline-go-online'));
    expect(readForceOffline()).toBe(false);
  });

  it('when the server is unreachable it says so and Retry connection probes it', async () => {
    markUnreachable();
    renderWithProviders(<OfflineHero lib={lib({ songs })} />);
    expect(screen.getByTestId('offline-hero')).toHaveTextContent('You’re offline');
    expect(screen.queryByTestId('offline-go-online')).not.toBeInTheDocument();
    await userEvent.click(screen.getByTestId('offline-retry-connection'));
    expect(probeServer).toHaveBeenCalledTimes(1);
  });
});
