import { useEffect, useState } from 'react';
import { remainingMs } from './engine/sleepTimer';
import type { SleepTimer } from './types';

/** The ms left on a sleep timer, re-read every second while one runs — only the
 * component showing the countdown re-renders, nothing else in the player. 0
 * when off. */
export function useSleepCountdown(timer: SleepTimer, now: () => number = Date.now): number {
  const [left, setLeft] = useState(() => remainingMs(timer, now()));
  useEffect(() => {
    setLeft(remainingMs(timer, now()));
    if (timer.kind === 'off') return;
    const id = setInterval(() => setLeft(remainingMs(timer, now())), 1000);
    return () => clearInterval(id);
  }, [timer, now]);
  return left;
}
