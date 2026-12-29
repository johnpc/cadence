import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { BookMetaText } from './BookMetaText';

const score = { rating: 4.3, count: 12345, source: 'hardcover' as const, url: 'u' };

describe('BookMetaText', () => {
  it('reads author · ★ score · length · parts · progress', () => {
    const { container } = render(
      <BookMetaText
        author="Mara Quill"
        score={score}
        length="10h 30m"
        parts={3}
        progressLabel="42% · 3h left"
      />,
    );
    expect(container.textContent).toBe('Mara Quill · ★4.3 · 10h 30m · 3 parts · 42% · 3h left');
    expect(screen.getByTestId('book-row-length')).toHaveTextContent('10h 30m');
  });

  it('the length leads when there is neither author nor score, and is left out when unknown', () => {
    const first = render(
      <BookMetaText author="" score={null} length="45m" parts={2} progressLabel={null} />,
    );
    expect(first.container.textContent).toBe('45m · 2 parts');
    first.unmount();
    const second = render(
      <BookMetaText
        author="Mara Quill"
        score={null}
        length={null}
        parts={1}
        progressLabel={null}
      />,
    );
    expect(second.container.textContent).toBe('Mara Quill');
    expect(screen.queryByTestId('book-row-length')).not.toBeInTheDocument();
  });

  it('leaves out what it does not know', () => {
    const { container } = render(
      <BookMetaText author="" score={null} parts={1} progressLabel={null} />,
    );
    expect(container.textContent).toBe('');
    expect(screen.queryByTestId('book-score')).not.toBeInTheDocument();
  });

  it('needs no separator before the score when there is no author', () => {
    const { container } = render(
      <BookMetaText author="" score={score} parts={1} progressLabel="Finished" />,
    );
    expect(container.textContent).toBe('★4.3 · Finished');
  });
});
