import { useLayoutEffect, useRef, useState } from 'react';
import { overflows } from './overflows';
import './discoverBooks.css';

/** A book's description from Open Library, clamped to six lines with "More"
 * (then "Less"). The toggle appears only when the text really overflows the
 * clamp, measured after layout. Renders nothing without a description. */
export function BookDescription({ text }: { text: string | null }) {
  const [expanded, setExpanded] = useState(false);
  const [clipped, setClipped] = useState(false);
  const ref = useRef<HTMLParagraphElement | null>(null);
  useLayoutEffect(() => {
    if (ref.current && !expanded) setClipped(overflows(ref.current));
  }, [text, expanded]);
  if (!text) return null;
  return (
    <section className="dbook__about" data-testid="discover-book-about">
      <h2 className="cad-headline">About</h2>
      <p
        ref={ref}
        className={`dbook__desc cad-meta${expanded ? '' : ' dbook__desc--clamped'}`}
        data-testid="discover-book-description"
      >
        {text}
      </p>
      {(clipped || expanded) && (
        <button
          type="button"
          className="dbook__more"
          aria-expanded={expanded}
          data-testid="discover-book-more"
          onClick={() => setExpanded((e) => !e)}
        >
          {expanded ? 'Less' : 'More'}
        </button>
      )}
    </section>
  );
}
