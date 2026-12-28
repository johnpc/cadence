import type { SleepTimer } from './types';
import { restoreTimer, SLEEP_OFF } from './engine/sleepTimer';

const KEY = 'cadence.sleepTimer';

/** Parse a stored timer; anything malformed is "off". Pure. */
export function parseSleepTimer(raw: string | null): SleepTimer {
  if (!raw) return SLEEP_OFF;
  try {
    const parsed = JSON.parse(raw) as { kind?: unknown; endsAt?: unknown };
    const endsAt = typeof parsed.endsAt === 'number' && Number.isFinite(parsed.endsAt);
    if (parsed.kind === 'minutes' && endsAt)
      return { kind: 'minutes', endsAt: parsed.endsAt as number };
    if (parsed.kind === 'chapter' && endsAt)
      return { kind: 'chapter', endsAt: parsed.endsAt as number };
    return SLEEP_OFF;
  } catch {
    return SLEEP_OFF;
  }
}

/** The timer the last run left armed, if its deadline is still ahead — so a
 * relaunch inside the window still falls silent on time. */
export function loadSleepTimer(now = Date.now()): SleepTimer {
  try {
    return restoreTimer(parseSleepTimer(localStorage.getItem(KEY)), now);
  } catch {
    return SLEEP_OFF;
  }
}

/** Persist the timer (off removes it). Best-effort. */
export function saveSleepTimer(timer: SleepTimer): void {
  try {
    if (timer.kind === 'off') localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, JSON.stringify(timer));
  } catch {
    // storage unavailable — the timer still runs this session
  }
}
