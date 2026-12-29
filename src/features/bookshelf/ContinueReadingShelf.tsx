import { useHistory } from 'react-router-dom';
import { Shelf } from '../home/Shelf';
import { TrackArt } from '../player/TrackArt';
import { bookPathForItem } from '../audiobook/bookPath';
import { bookTitle } from '../audiobook/bookTitle';
import { useAudiobookHighlights } from '../audiobook/useAudiobookLibrary';
import { partFraction, readingBooks } from './continueReading';
import '../home/home.css';
import '../audiobook/bookRow.css';

/** Home's books shelf: the audiobooks you are in the middle of, most recent
 * first, each card opening its book page (where Resume is the first button).
 * Hidden until there is something under way — Home never shows an empty box. */
export function ContinueReadingShelf() {
  const history = useHistory();
  const books = readingBooks(useAudiobookHighlights());
  if (books.length === 0) return null;
  return (
    <Shelf
      title="Continue reading"
      isLoading={false}
      isError={false}
      onRetry={() => undefined}
      isEmpty={false}
      seeAllHref="/audiobooks"
      testId="continue-reading-shelf"
    >
      {books.map((item) => (
        <div className="album-card" data-testid="reading-card" key={item.Id}>
          <button
            type="button"
            className="album-card__hit"
            data-testid="reading-card-open"
            onClick={() => history.push(bookPathForItem(item))}
            aria-label={`Open ${bookTitle(item, 2)}`}
          >
            <TrackArt item={item} size={140} />
            <span className="album-card__title">{bookTitle(item, 2)}</span>
            <span className="album-card__artist">
              {item.AlbumArtist ?? item.Artists?.[0] ?? ''}
            </span>
            <span
              className="book-row__bar"
              data-testid="reading-card-progress"
              style={{ ['--frac' as string]: partFraction(item) }}
            />
          </button>
        </div>
      ))}
    </Shelf>
  );
}
