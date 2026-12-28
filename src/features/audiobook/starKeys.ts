import { MAX_STARS, MIN_STARS } from './bookRatingsApi';

/** The star a key press moves a radio-group rating to, or null when the key is
 * not a rating key. Right/Up add a star, Left/Down take one (never below 1 — the
 * keyboard never clears; a tap on the lit star does), Home/End jump. Pure. */
export function starKeyTarget(key: string, value: number): number | null {
  switch (key) {
    case 'ArrowRight':
    case 'ArrowUp':
      return Math.min(MAX_STARS, Math.max(MIN_STARS, value + 1));
    case 'ArrowLeft':
    case 'ArrowDown':
      return Math.max(MIN_STARS, value - 1);
    case 'Home':
      return MIN_STARS;
    case 'End':
      return MAX_STARS;
    default:
      return null;
  }
}
