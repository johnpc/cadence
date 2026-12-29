import type { ReactNode } from 'react';
import { LoadState } from '../../components/LoadState';
import { ShelfSkeleton } from '../../components/Skeleton';
import './discover.css';

export interface ShelfState {
  isLoading: boolean;
  isError: boolean;
  refetch: () => unknown;
}

/** A Discover page section: an `h2.cad-headline` title, an optional one-line
 * explanation, and its own load handling (every data section goes through
 * LoadState). Children are one or more `CardRow`s. */
export function DiscoverShelf({
  title,
  subtitle,
  state,
  isEmpty,
  emptyTitle = 'Nothing here yet',
  emptyMessage,
  hideWhenEmpty = false,
  testId,
  children,
}: {
  title: string;
  subtitle?: string;
  state: ShelfState;
  isEmpty: boolean;
  emptyTitle?: string;
  emptyMessage?: string;
  /** Hide the whole section once it has loaded empty (no bare "nothing" box). */
  hideWhenEmpty?: boolean;
  testId: string;
  children: ReactNode;
}) {
  if (hideWhenEmpty && !state.isLoading && !state.isError && isEmpty) return null;
  return (
    <section className="dshelf" data-testid={testId}>
      <div className="dshelf__head">
        <h2 className="dshelf__title cad-headline">{title}</h2>
        {subtitle && <p className="dshelf__subtitle cad-meta">{subtitle}</p>}
      </div>
      <LoadState
        isLoading={state.isLoading}
        isError={state.isError}
        onRetry={() => void state.refetch()}
        isEmpty={isEmpty}
        emptyTitle={emptyTitle}
        emptyMessage={emptyMessage}
        skeleton={<ShelfSkeleton />}
      >
        {children}
      </LoadState>
    </section>
  );
}

/** A row of cards: a sideways snap-scroll on the phone, a wrapped grid on
 * desktop (CSS). `label` is a group kicker inside the section ("Artists"). */
export function CardRow({
  label,
  testId,
  children,
}: {
  label?: string;
  testId: string;
  children: ReactNode;
}) {
  return (
    <>
      {label && <span className="dshelf__group cad-kicker">{label}</span>}
      <div className="dshelf__row" data-testid={testId}>
        {children}
      </div>
    </>
  );
}
