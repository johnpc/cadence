import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { BookMetaText } from './BookMetaText';

const score = { rating: 4.3, count: 12345, source: 'hardcover' as const, url: 'u' };

describe('BookMetaText', () => {
  it('reads author · ★ score · parts · progress', () => {
    const { container } = render(
      <BookMetaText author="Mara Quill" score={score} parts={3} progressLabel="42% · 3h left" />,
    );
    expect(container.textContent).toBe('Mara Quill · ★4.3 · 3 parts · 42% · 3h left');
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
