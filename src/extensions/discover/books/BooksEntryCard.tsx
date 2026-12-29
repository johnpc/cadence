import { useHistory } from 'react-router-dom';
import { discoverBooksPath } from '../discoverPaths';
import './discoverBooks.css';

/** The slim card at the top of Discover that leads to the books half: a
 * kicker, one sentence and the one action, in the same grammar as every card. */
export function BooksEntryCard() {
  const history = useHistory();
  return (
    <article className="dentry" data-testid="discover-books-entry">
      <div className="dentry__text">
        <span className="cad-kicker">Books</span>
        <p className="dentry__status">
          Audiobooks trending now, new from your authors, and anything you search for
        </p>
      </div>
      <button
        type="button"
        className="dcard__action dcard__action--primary dentry__action"
        data-testid="discover-books-entry-action"
        onClick={() => history.push(discoverBooksPath())}
      >
        Discover books
      </button>
    </article>
  );
}
