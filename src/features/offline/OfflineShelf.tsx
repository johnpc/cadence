import { Link } from 'react-router-dom';
import { OfflineTile } from './OfflineTile';
import type { OfflineShelfItem } from './offlineJumpBackIn';
import '../home/home.css';

/** A Home-style horizontal shelf of downloaded collections. Renders nothing when
 * empty — the offline home only shows what the device actually holds. `seeAllHref`
 * opens the Downloads tab on that category. */
export function OfflineShelf({
  title,
  items,
  seeAllHref,
  testId = 'offline-shelf',
}: {
  title: string;
  items: OfflineShelfItem[];
  seeAllHref?: string;
  testId?: string;
}) {
  if (items.length === 0) return null;
  return (
    <section className="shelf" data-testid={testId}>
      <div className="shelf__head">
        <h2 className="shelf__title cad-headline">{title}</h2>
        {seeAllHref && (
          <Link className="shelf__see-all" to={seeAllHref} data-testid="shelf-see-all">
            Show all
          </Link>
        )}
      </div>
      <div className="shelf__row">
        {items.map(({ kind, group }) => (
          <OfflineTile key={`${kind}:${group.id}`} group={group} kind={kind} />
        ))}
      </div>
    </section>
  );
}
