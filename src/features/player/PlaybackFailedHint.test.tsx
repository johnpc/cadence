import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PlaybackFailedHint } from './PlaybackFailedHint';
import { renderWithProviders, stubPlayer } from '../../test/renderWithProviders';

describe('PlaybackFailedHint', () => {
  it('says nothing while playback is healthy', () => {
    renderWithProviders(<PlaybackFailedHint variant="player" />, {
      player: stubPlayer({ playbackFailed: false }),
    });
    expect(screen.queryByTestId('player-failed-hint')).toBeNull();
  });

  it('tells the listener how to recover, in whichever player they are looking at', () => {
    const player = stubPlayer({ playbackFailed: true });
    const { unmount } = renderWithProviders(<PlaybackFailedHint variant="player" />, { player });
    expect(screen.getByTestId('player-failed-hint')).toHaveTextContent(
      'Couldn’t play — tap play to retry',
    );
    unmount();
    renderWithProviders(<PlaybackFailedHint variant="mini" />, { player });
    expect(screen.getByTestId('mini-failed-hint')).toBeInTheDocument();
  });
});
