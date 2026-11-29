import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { PlaybackSpeed } from './PlaybackSpeed';
import { renderWithProviders, stubPlayer } from '../../test/renderWithProviders';

describe('PlaybackSpeed', () => {
  it('shows one preset row per kind, each marking its own speed', () => {
    renderWithProviders(<PlaybackSpeed />, {
      player: stubPlayer({ rates: { music: 1, audiobook: 1.5 } }),
    });
    expect(screen.getByTestId('speed-music-1')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('speed-music-1')).toHaveTextContent('Normal');
    expect(screen.getByTestId('speed-music-1.5')).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByTestId('speed-audiobook-1.5')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('speed-audiobook-1.5')).toHaveTextContent('1.5×');
    expect(screen.getByTestId('speed-music')).toHaveAccessibleName('Music');
    expect(screen.getByTestId('speed-audiobook')).toHaveAccessibleName('Audiobooks');
  });

  it('sets only the tapped kind', async () => {
    const setRateFor = vi.fn();
    renderWithProviders(<PlaybackSpeed />, { player: stubPlayer({ setRateFor }) });
    await userEvent.click(screen.getByTestId('speed-audiobook-2'));
    expect(setRateFor).toHaveBeenCalledWith('audiobook', 2);
    await userEvent.click(screen.getByTestId('speed-music-1.25'));
    expect(setRateFor).toHaveBeenCalledWith('music', 1.25);
  });
});
