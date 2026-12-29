import { useState } from 'react';
import { IonIcon } from '@ionic/react';
import { moon, moonOutline } from 'ionicons/icons';
import { usePlayer } from './usePlayer';
import { useSleepCountdown } from './useSleepCountdown';
import { formatRemaining, sleepLabel } from './sleepLabel';
import { LazySleepSheet } from './LazySleepSheet';
import './sleepButton.css';

/** Whether the sleep sheet is showing. One value, not a boolean pair. */
type Sheet = 'closed' | 'open';

/**
 * The full player's sleep timer, in the header's right-hand slot (opposite the
 * close chevron, always in reach): a moon when off; while a timer runs, an
 * accent pill with the live countdown. Tapping opens the sleep sheet. The
 * countdown re-renders only this button, once a second.
 */
export function SleepButton() {
  const { sleep } = usePlayer();
  const left = useSleepCountdown(sleep);
  const [sheet, setSheet] = useState<Sheet>('closed');
  const running = sleep.kind !== 'off';
  const remaining = formatRemaining(left);
  const label = sleepLabel(sleep, remaining) ?? 'Sleep timer';
  return (
    <>
      <button
        type="button"
        className={running ? 'sleep-button sleep-button--on' : 'sleep-button'}
        onClick={() => setSheet('open')}
        aria-label={label}
        aria-haspopup="dialog"
        aria-expanded={sheet === 'open'}
        data-testid="sleep-button"
        data-sleep={sleep.kind}
      >
        <IonIcon icon={running ? moon : moonOutline} aria-hidden="true" />
        {running && (
          <span className="sleep-button__time" data-testid="sleep-remaining">
            {remaining}
          </span>
        )}
      </button>
      <LazySleepSheet open={sheet === 'open'} onClose={() => setSheet('closed')} />
    </>
  );
}
