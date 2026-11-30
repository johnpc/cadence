import { usePlayer } from './usePlayer';
import './playbackFailedHint.css';

/**
 * What a listener sees when playback died while they weren't looking — iOS
 * drops a paused stream after a long background, and the toast that used to
 * report it fired during the foreground transition, where nobody could read
 * it. A line that stays until it's fixed beats a message nobody sees: tapping
 * play reloads the track and this disappears.
 *
 * A span, not a paragraph: in the mini-player it sits inside the bar's tappable
 * button, where only phrasing content is valid.
 */
export function PlaybackFailedHint({ variant }: { variant: 'player' | 'mini' }) {
  const { playbackFailed } = usePlayer();
  if (!playbackFailed) return null;
  return (
    <span
      className={`playback-failed playback-failed--${variant} cad-meta`}
      role="status"
      data-testid={variant === 'mini' ? 'mini-failed-hint' : 'player-failed-hint'}
    >
      Couldn’t play — tap play to retry
    </span>
  );
}
