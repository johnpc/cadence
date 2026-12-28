import { SLEEP_EXTEND_MINUTES, SLEEP_MINUTE_PRESETS } from './engine/sleepTimer';
import { minutesLabel } from './sleepLabel';
import type { SleepTimer } from './types';

/** One row of the sleep sheet, in Ionic's action-sheet button shape. */
export interface SleepSheetButton {
  text: string;
  role?: 'cancel' | 'destructive';
  cssClass?: string;
  handler?: () => void;
  /** For tests and e2e: which choice this is. */
  id: string;
}

export interface SleepSheetActions {
  pickMinutes: (minutes: number) => void;
  /** Sleep when the current chapter / part / track ends. */
  pickChapter: () => void;
  extend: () => void;
  off: () => void;
}

/**
 * The sleep sheet's rows: while a timer runs, "+15 min" and "Turn off" come
 * first (that is what someone half-asleep reaches for); then the minute presets;
 * then the end-of-chapter row (worded for a book or a song); then Cancel.
 */
export function sleepSheetButtons(
  timer: SleepTimer,
  o: { audiobook: boolean; chapterKnown: boolean },
  a: SleepSheetActions,
): SleepSheetButton[] {
  const rows: SleepSheetButton[] = [];
  if (timer.kind !== 'off') {
    rows.push({
      id: 'extend',
      text: `+${SLEEP_EXTEND_MINUTES} min`,
      cssClass: 'sleep-sheet__row--on',
      handler: a.extend,
    });
    rows.push({ id: 'off', text: 'Turn off', role: 'destructive', handler: a.off });
  }
  for (const m of SLEEP_MINUTE_PRESETS) {
    rows.push({ id: `minutes-${m}`, text: minutesLabel(m), handler: () => a.pickMinutes(m) });
  }
  if (o.chapterKnown) {
    rows.push({
      id: 'chapter',
      text: o.audiobook ? 'End of chapter' : 'End of track',
      handler: a.pickChapter,
    });
  }
  rows.push({ id: 'cancel', text: 'Cancel', role: 'cancel' });
  return rows;
}
