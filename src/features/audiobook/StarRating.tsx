import { IonIcon } from '@ionic/react';
import { star, starOutline } from 'ionicons/icons';
import { useRef } from 'react';
import { MAX_STARS, MIN_STARS } from './bookRatingsApi';
import { starKeyTarget } from './starKeys';
import './starRating.css';

/** Five tappable stars (1–5). Built as a radio group: one radio per star, the
 * lit one checked, arrow keys move the value, and tapping the star that is
 * already the rating clears it (0). Style follows the design tokens only. */
export function StarRating({
  value,
  onChange,
  disabled = false,
  label = 'Rate this book',
}: {
  value: number;
  onChange: (next: number) => void;
  disabled?: boolean;
  label?: string;
}) {
  const stars = Array.from({ length: MAX_STARS }, (_, i) => i + MIN_STARS);
  const group = useRef<HTMLDivElement>(null);
  const focusStar = (n: number) =>
    group.current?.querySelector<HTMLButtonElement>(`[data-star="${n}"]`)?.focus();
  return (
    <div
      ref={group}
      className="star-rating"
      role="radiogroup"
      aria-label={label}
      data-testid="star-rating"
      data-value={value}
      onKeyDown={(e) => {
        const next = starKeyTarget(e.key, value);
        if (next === null) return;
        e.preventDefault();
        onChange(next);
        focusStar(next);
      }}
    >
      {stars.map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={value === n}
          aria-label={`${n} ${n === 1 ? 'star' : 'stars'}`}
          data-star={n}
          data-testid={`star-${n}`}
          tabIndex={value === n || (value === 0 && n === MIN_STARS) ? 0 : -1}
          disabled={disabled}
          className={n <= value ? 'star-rating__star star-rating__star--lit' : 'star-rating__star'}
          onClick={() => onChange(n === value ? 0 : n)}
        >
          <IonIcon icon={n <= value ? star : starOutline} aria-hidden="true" />
        </button>
      ))}
    </div>
  );
}
