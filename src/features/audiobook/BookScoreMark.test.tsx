import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { BookScoreMark } from './BookScoreMark';

describe('BookScoreMark', () => {
  it('shows the one-decimal rating with the full story as its accessible name', () => {
    render(<BookScoreMark score={{ rating: 4.51, count: 10387, source: 'hardcover', url: 'u' }} />);
    const mark = screen.getByTestId('book-score');
    expect(mark).toHaveTextContent('★4.5');
    expect(mark).toHaveAttribute('aria-label', 'Hardcover rating 4.5 from 10,387 readers');
    expect(mark).toHaveAttribute('title', 'Hardcover rating 4.5 from 10,387 readers');
  });
});
