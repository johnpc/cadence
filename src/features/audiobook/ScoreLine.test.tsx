import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@capacitor/browser', () => ({ Browser: { open: vi.fn() } }));
import { Browser } from '@capacitor/browser';
import { ScoreLine } from './ScoreLine';

const score = {
  rating: 4.51,
  count: 10387,
  source: 'hardcover' as const,
  url: 'https://hardcover.app/books/phm',
};

afterEach(() => {
  vi.mocked(Browser.open).mockClear();
});

describe('ScoreLine', () => {
  it('spells out the rating, the count and the named source', () => {
    render(<ScoreLine score={score} />);
    expect(screen.getByTestId('book-score-line')).toHaveTextContent(
      '4.5 · 10,387 ratings on Hardcover',
    );
    expect(screen.getByTestId('book-score-line')).toHaveTextContent(
      'Hardcover rating 4.5 from 10,387 readers',
    );
  });

  it('links the source name to the book page and opens it in the system browser', async () => {
    vi.mocked(Browser.open).mockImplementation(async () => undefined);
    render(<ScoreLine score={score} />);
    const link = screen.getByTestId('book-score-source');
    expect(link).toHaveAttribute('href', score.url);
    expect(link).toHaveAttribute('target', '_blank');
    await userEvent.click(link);
    expect(Browser.open).toHaveBeenCalledWith({ url: score.url });
  });

  it('uses the singular for one rating and names Open Library', () => {
    render(<ScoreLine score={{ ...score, count: 1, source: 'openlibrary' }} />);
    expect(screen.getByTestId('book-score-line')).toHaveTextContent('1 rating on Open Library');
  });

  it('stays quiet when the browser refuses to open', async () => {
    vi.mocked(Browser.open).mockImplementation(async () => {
      throw new Error('no');
    });
    render(<ScoreLine score={score} />);
    await userEvent.click(screen.getByTestId('book-score-source'));
    // Let the rejected promise settle inside the component's own catch.
    await new Promise((r) => setTimeout(r, 0));
    expect(Browser.open).toHaveBeenCalledTimes(1);
  });
});
