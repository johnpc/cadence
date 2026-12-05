import { useRef, useState, type PointerEvent } from 'react';
import { LETTERS, letterAtY, targetLetter } from './letterIndex';
import './letterRail.css';

/** The A–Z index down the right edge of the Books list (iOS Contacts style).
 * Tap a letter to jump to the first book filed under it; drag along the rail
 * to sweep through the alphabet with a big hint of the letter under your
 * finger. A letter with no books is dimmed but still works — it lands on the
 * nearest letter that has some (letterIndex.targetLetter). */
export function LetterRail({
  available,
  onJump,
}: {
  available: ReadonlySet<string>;
  onJump: (letter: string) => void;
}) {
  const rail = useRef<HTMLElement>(null);
  // A pointer gesture already jumped; swallow the click that follows it so a
  // tap doesn't jump twice (keyboard activation still comes through as a click).
  const pointerJumped = useRef(false);
  const [hint, setHint] = useState<string | null>(null);

  const jump = (letter: string) => {
    const target = targetLetter(letter, available);
    if (!target) return;
    setHint(target);
    onJump(target);
  };
  const jumpAtPointer = (e: PointerEvent<HTMLElement>) => {
    const box = rail.current?.getBoundingClientRect();
    if (!box) return;
    jump(LETTERS[letterAtY(box, LETTERS.length, e.clientY)]);
  };

  return (
    <nav
      ref={rail}
      className="letter-rail"
      aria-label="Jump to letter"
      data-testid="letter-rail"
      onPointerDown={(e) => {
        pointerJumped.current = true;
        // Keep the sweep even when the finger leaves the rail (jsdom lacks it).
        if (typeof e.currentTarget.setPointerCapture === 'function') {
          e.currentTarget.setPointerCapture(e.pointerId);
        }
        jumpAtPointer(e);
      }}
      onPointerMove={(e) => {
        if (e.buttons !== 0) jumpAtPointer(e);
      }}
      onPointerUp={() => setHint(null)}
      onPointerCancel={() => setHint(null)}
    >
      {hint && (
        <span className="letter-rail__hint" aria-hidden="true" data-testid="letter-rail-hint">
          {hint}
        </span>
      )}
      {LETTERS.map((letter) => {
        const has = available.has(letter);
        return (
          <button
            key={letter}
            type="button"
            className={
              has ? 'letter-rail__letter' : 'letter-rail__letter letter-rail__letter--empty'
            }
            data-testid="letter-rail-letter"
            data-letter={letter}
            aria-disabled={!has}
            tabIndex={has ? 0 : -1}
            aria-label={letter === '#' ? 'Numbers and symbols' : letter}
            onClick={() => {
              if (pointerJumped.current) {
                pointerJumped.current = false;
                return;
              }
              jump(letter);
            }}
          >
            {letter}
          </button>
        );
      })}
    </nav>
  );
}
