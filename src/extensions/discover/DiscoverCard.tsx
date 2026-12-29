import { useState } from 'react';
import type { CardCopy } from './discoverCopy';
import type { Availability } from './discoverTypes';
import './discover.css';

/** The card's art: the remote picture, else a lettered tile (there is no
 * Jellyfin art for things not on Cadence yet). */
export function CardArt({
  src,
  title,
  className = 'dcard__art',
}: {
  src: string | null;
  title: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  if (src && !failed) {
    return (
      <img className={className} src={src} alt="" loading="lazy" onError={() => setFailed(true)} />
    );
  }
  return (
    <span className={className} aria-hidden="true">
      {title.trim().charAt(0).toUpperCase()}
    </span>
  );
}

/** The green button kinds: they change what's on Cadence / in Your Library. */
const PRIMARY = new Set(['add', 'look', 'follow', 'shelve']);

/** Every Discover card: art + title (tap opens, when it has a page), a KICKER
 * (where it comes from), a STATUS sentence (where it stands with Cadence — wraps,
 * never truncated) and ONE action: a button, or — while something is being added —
 * a quiet pulsing badge. Plain React + CSS (Ionic is for the shell only).
 * Music art is square; a book's cover is 2:3 (`dcard--book`). */
export function DiscoverCard({
  kind,
  title,
  subtitle,
  meta,
  art,
  copy,
  availability,
  busy = false,
  disabled = false,
  onOpen,
  onAction,
  cardRef,
}: {
  kind: 'artist' | 'album' | 'playlist' | 'book';
  title: string;
  subtitle?: string;
  /** A quiet facts line under the subtitle ("★ 4.4 · 16k readers"). */
  meta?: string;
  art: string | null;
  copy: CardCopy;
  availability?: Availability;
  busy?: boolean;
  /** The action can't run right now (e.g. BookGrab is down) — shown, not offered. */
  disabled?: boolean;
  onOpen?: () => void;
  onAction?: () => void;
  cardRef?: (el: HTMLElement | null) => void;
}) {
  const { action } = copy;
  return (
    <article
      ref={cardRef}
      className={`dcard dcard--${kind}`}
      data-testid="discover-card"
      data-kind={kind}
      data-name={title}
      data-availability={availability}
    >
      <div className="dcard__top">
        <CardArt src={art} title={title} />
        <div className="dcard__text">
          <span className="dcard__kicker cad-kicker" data-testid="discover-kicker">
            {copy.kicker}
          </span>
          {onOpen ? (
            <button
              type="button"
              className="dcard__title"
              data-testid="discover-card-open"
              onClick={onOpen}
            >
              {title}
            </button>
          ) : (
            <span className="dcard__title" data-testid="discover-card-title">
              {title}
            </span>
          )}
          {subtitle && <span className="dcard__subtitle cad-meta">{subtitle}</span>}
          {meta && (
            <span className="dcard__meta cad-meta" data-testid="discover-meta">
              {meta}
            </span>
          )}
        </div>
      </div>
      <p className="dcard__status cad-meta" data-testid="discover-status">
        {copy.status}
      </p>
      {action ? (
        <button
          type="button"
          className={
            PRIMARY.has(action.kind) ? 'dcard__action dcard__action--primary' : 'dcard__action'
          }
          data-testid="discover-action"
          data-action={action.kind}
          disabled={busy || disabled}
          onClick={onAction}
        >
          {busy ? 'Working…' : action.label}
        </button>
      ) : (
        availability === 'BeingAdded' && (
          <span className="dcard__badge" role="status" data-testid="discover-badge">
            <span className="dcard__pulse" aria-hidden="true" />
            On its way
          </span>
        )
      )}
    </article>
  );
}
