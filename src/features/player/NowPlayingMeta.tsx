import { IonIcon } from '@ionic/react';
import { moon, tv } from 'ionicons/icons';
import { usePlayer } from './usePlayer';
import { TrackArt } from './TrackArt';
import { artistLine } from './playerFormat';
import { useSwipeUp } from './useSwipeUp';
import { PlaybackFailedHint } from './PlaybackFailedHint';
import type { JellyfinItem } from '../../lib/jellyfinTypes';

/** The mini-player's tappable art + title + subtitle. The subtitle shows the
 * artist (with a small moon in front while a sleep timer runs), a "casting to
 * <device>" pill when a cast session is active, or — when playback has failed —
 * the retry hint, so the bar itself says why it's silent. Tap — or swipe up — to
 * open the full player. */
export function NowPlayingMeta({
  track,
  casting,
  deviceName,
  onOpen,
  failed = false,
}: {
  track: JellyfinItem;
  casting: boolean;
  deviceName: string;
  onOpen: () => void;
  failed?: boolean;
}) {
  const swipeUp = useSwipeUp(onOpen);
  const sleeping = usePlayer().sleep.kind !== 'off';
  return (
    <button className="npbar__open" onClick={onOpen} data-testid="now-playing-open" {...swipeUp}>
      <TrackArt item={track} size={40} />
      <span className="npbar__meta">
        <span className="npbar__title" data-testid="now-playing-title">
          {track.Name}
        </span>
        <span className="npbar__artist">
          {failed ? (
            <PlaybackFailedHint variant="mini" />
          ) : casting ? (
            <span className="npbar__casting" data-testid="now-playing-cast">
              <IonIcon icon={tv} aria-hidden="true" /> {deviceName || 'TV'}
            </span>
          ) : (
            <>
              {sleeping && (
                <IonIcon
                  className="npbar__sleep"
                  icon={moon}
                  aria-label="Sleep timer on"
                  data-testid="now-playing-sleep"
                />
              )}
              {artistLine(track)}
            </>
          )}
        </span>
      </span>
    </button>
  );
}
