import { IonActionSheet } from '@ionic/react';
import { usePlayer } from './usePlayer';
import { usePlayerProgress } from './PlayerProgressContext';
import { useChapters } from '../audiobook/useChapters';
import { isAudiobook } from '../audiobook/isAudiobook';
import {
  chapterDeadline,
  chapterTimer,
  minutesTimer,
  SLEEP_EXTEND_MINUTES,
  SLEEP_OFF,
} from './engine/sleepTimer';
import { chapterEndSeconds } from './sleepChapterEnd';
import { sleepSheetButtons } from './sleepSheetButtons';
import { useSleepCountdown } from './useSleepCountdown';
import { formatRemaining, sleepLabel } from './sleepLabel';

/**
 * The sleep timer's choices as an action sheet: minute presets, the end of the
 * current chapter (a part or a song when there are no markers), and — while a
 * timer runs — "+15 min" and "Turn off". Picking anything closes the sheet.
 */
export function SleepSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { sleep, armSleep, extendSleep, current, rate } = usePlayer();
  const { position, duration } = usePlayerProgress();
  const { chapters } = useChapters(current);
  const left = useSleepCountdown(sleep);
  const chapterEnd = chapterEndSeconds(chapters, position, duration);
  const buttons = sleepSheetButtons(
    sleep,
    { audiobook: isAudiobook(current), chapterKnown: Number.isFinite(chapterEnd) },
    {
      pickMinutes: (minutes) => armSleep(minutesTimer(minutes, Date.now())),
      pickChapter: () =>
        armSleep(chapterTimer(chapterDeadline({ position, chapterEnd, rate, now: Date.now() }))),
      extend: () => extendSleep(SLEEP_EXTEND_MINUTES),
      off: () => armSleep(SLEEP_OFF),
    },
  );
  return (
    <IonActionSheet
      isOpen={open}
      data-testid="sleep-sheet"
      header={sleepLabel(sleep, formatRemaining(left)) ?? 'Sleep timer'}
      buttons={buttons.map((b) => ({
        text: b.text,
        role: b.role,
        cssClass: b.cssClass,
        handler: b.handler,
        htmlAttributes: { 'data-testid': `sleep-${b.id}` },
      }))}
      onDidDismiss={onClose}
    />
  );
}
