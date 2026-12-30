import { IonBackButton, IonSearchbar } from '@ionic/react';
import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { BarPage } from '../../../components/barPage/BarPage';
import { pageTitleProps } from '../../../components/barPage/usePageBar';
import { isExtensionEnabled } from '../../flags';
import { queryFromSearch } from '../discoverPaths';
import { isSearchable, useSettledQuery } from '../discoverQueries';
import { BookGrabBanner } from './BookGrabBanner';
import {
  BookNewReleasesSection,
  BookSearchResults,
  PopularNewSection,
  TrendingBooksSection,
} from './BookSections';
import { CommunityBooksSection } from './CommunityBooksSection';
import { EditionsSheet } from './EditionsSheet';
import { bookAddState } from './bookCopy';
import { useBookGrabStatus } from './bookDiscoverQueries';
import { useAddBook } from './useAddBook';
import '../discover.css';
import './discoverBooks.css';

/** Discover books — audiobooks NOT on Cadence yet: search any book to add,
 * new books from the authors already on Cadence, popular new releases and
 * what's trending on Hardcover (Open Library on a server without a Hardcover
 * token). Every card says where the book stands with Cadence and offers one
 * action; "Add to Cadence" opens the editions sheet (BookGrab). When BookGrab
 * is not ready a banner says why and the Add buttons go grey. */
export function DiscoverBooksPage() {
  const fromLink = queryFromSearch(useLocation().search);
  const [query, setQuery] = useState(fromLink);
  useEffect(() => {
    if (fromLink) setQuery(fromLink);
  }, [fromLink]);
  const settled = useSettledQuery(query);
  const add = useAddBook();
  const status = useBookGrabStatus();
  const actions = { add, addState: bookAddState(isExtensionEnabled('bookGrab'), status.data) };
  // On a books-only server /discover itself lands here, so Back goes to Books.
  const back = isExtensionEnabled('discover') ? '/discover' : '/audiobooks';
  return (
    <BarPage kind="detail" title="Discover books" start={<IonBackButton defaultHref={back} />}>
      <h1 {...pageTitleProps} className="dbooks__title cad-h1" data-testid="discover-books-title">
        Discover books
      </h1>
      <div className="discover__search dbooks__search">
        <IonSearchbar
          value={query}
          debounce={0}
          placeholder="Search any book to add to Cadence"
          onIonInput={(e) => setQuery(e.detail.value ?? '')}
          data-testid="discover-books-search"
        />
      </div>
      <p className="discover__hint cad-meta" data-testid="discover-books-hint">
        Audiobooks not on Cadence yet can be added here. Your Library is what you’ve saved.
      </p>
      <BookGrabBanner status={status.data} />
      <div className="discover__body" data-testid="discover-books">
        {isSearchable(settled) ? (
          <BookSearchResults query={settled} actions={actions} />
        ) : (
          <>
            <CommunityBooksSection />
            <BookNewReleasesSection actions={actions} />
            <PopularNewSection actions={actions} />
            <TrendingBooksSection actions={actions} />
          </>
        )}
      </div>
      <EditionsSheet book={add.sheet} grab={add.grab} onPick={add.pick} onClose={add.close} />
    </BarPage>
  );
}
