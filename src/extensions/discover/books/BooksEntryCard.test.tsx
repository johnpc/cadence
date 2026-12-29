import { fireEvent, screen } from '@testing-library/react';
import { useLocation } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { renderWithProviders } from '../../../test/renderWithProviders';
import { BooksEntryCard } from './BooksEntryCard';

function Where() {
  return <p data-testid="where">{useLocation().pathname}</p>;
}

describe('BooksEntryCard', () => {
  it('reads kicker, sentence and one action, which opens Discover books', () => {
    renderWithProviders(
      <>
        <BooksEntryCard />
        <Where />
      </>,
    );
    const card = screen.getByTestId('discover-books-entry');
    expect(card).toHaveTextContent('Books');
    expect(card).toHaveTextContent(
      'Audiobooks trending now, new from your authors, and anything you search for',
    );
    const action = screen.getByTestId('discover-books-entry-action');
    expect(action).toHaveTextContent('Discover books');
    fireEvent.click(action);
    expect(screen.getByTestId('where')).toHaveTextContent('/discover/books');
  });
});
