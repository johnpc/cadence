import type { SleepTimer } from './types';

/** A countdown as `m:ss` under an hour, `h:mm:ss` from an hour up — what the
 * sleep button shows while a timer runs. Negative or junk reads as 0:00. */
export function formatRemaining(ms: number): string {
  const total = Number.isFinite(ms) && ms > 0 ? Math.ceil(ms / 1000) : 0;
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const mm = String(m).padStart(h > 0 ? 2 : 1, '0');
  const ss = String(s).padStart(2, '0');
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

/** What a running timer will do, for the sheet's header and the button's
 * accessible name; null when off. */
export function sleepLabel(timer: SleepTimer, remaining: string): string | null {
  if (timer.kind === 'off') return null;
  if (timer.kind === 'chapter') return `Sleep at the end of this chapter (${remaining})`;
  return `Sleep in ${remaining}`;
}

/** A minute preset's label: "5 min", "45 min", "1 hour". */
export function minutesLabel(minutes: number): string {
  if (minutes === 60) return '1 hour';
  if (minutes % 60 === 0) return `${minutes / 60} hours`;
  return `${minutes} min`;
}
