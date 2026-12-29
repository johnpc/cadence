import { BarPage } from '../../components/barPage/BarPage';
import { DiscoverBooksButton } from '../../extensions/slots/BooksExtras';
import { Audiobooks } from './Audiobooks';

/** The Books tab: the audiobook library, under its large "Books" title. The
 * bar's compass leads to Discover books (an extension — shown only where the
 * server offers it). */
export function AudiobooksPage() {
  return (
    <BarPage kind="tab-root" title="Books" end={<DiscoverBooksButton />}>
      <Audiobooks />
    </BarPage>
  );
}
