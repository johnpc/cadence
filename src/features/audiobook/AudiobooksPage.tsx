import { BarPage } from '../../components/barPage/BarPage';
import { DiscoverBooksButton } from '../../extensions/slots/BooksExtras';
import { Audiobooks } from './Audiobooks';
import { useBooksTabLabel } from '../bookshelf/useBooksTabLabel';

/** The Books tab: the audiobook library, under its large title — "Your Bookshelf"
 * when the server keeps one per user, "Books" otherwise. The
 * bar's compass leads to Discover books (an extension — shown only where the
 * server offers it). */
export function AudiobooksPage() {
  const title = useBooksTabLabel();
  return (
    <BarPage kind="tab-root" title={title} end={<DiscoverBooksButton />}>
      <Audiobooks />
    </BarPage>
  );
}
