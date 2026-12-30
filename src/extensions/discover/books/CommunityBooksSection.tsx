import { CardRow, DiscoverShelf } from '../DiscoverShelf';
import { useCommunityBooks } from './bookDiscoverQueries';
import { COMMUNITY_KICKER } from './bookCopy';
import { CommunityCard } from './CommunityCard';

/** "From the community": what readers on this Cadence finished, are reading,
 * rated and shelved — the same shelf Home has for music, fed by the plugin
 * (Jellyfin hides other users' play state). Hidden when there is nothing to
 * tell, or when the server has no such feed. */
export function CommunityBooksSection() {
  const q = useCommunityBooks();
  const items = q.data?.Items ?? [];
  return (
    <DiscoverShelf
      title={COMMUNITY_KICKER}
      subtitle="What readers on Cadence are up to"
      state={q}
      isEmpty={items.length === 0}
      hideWhenEmpty
      testId="discover-books-community"
    >
      <CardRow testId="discover-books-community-row">
        {items.map((item) => (
          <CommunityCard key={`${item.Kind}|${item.ItemId}|${item.UserName ?? ''}`} item={item} />
        ))}
      </CardRow>
    </DiscoverShelf>
  );
}
