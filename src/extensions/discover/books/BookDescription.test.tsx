import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BookDescription } from './BookDescription';
import { overflows } from './overflows';

/** jsdom lays nothing out: pretend the clamped paragraph is `taller` than its box. */
function pretendOverflow(taller: boolean) {
  vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(taller ? 200 : 100);
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(100);
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('BookDescription', () => {
  it('overflows() compares the two heights with a 1px tolerance', () => {
    expect(overflows({ scrollHeight: 101, clientHeight: 100 })).toBe(false);
    expect(overflows({ scrollHeight: 102, clientHeight: 100 })).toBe(true);
  });

  it('renders nothing without a description', () => {
    render(<BookDescription text={null} />);
    expect(screen.queryByTestId('discover-book-about')).toBeNull();
  });

  it('a short description is shown whole, with no toggle', () => {
    pretendOverflow(false);
    render(<BookDescription text="Short." />);
    expect(screen.getByTestId('discover-book-description')).toHaveTextContent('Short.');
    expect(screen.getByTestId('discover-book-description').className).toContain('--clamped');
    expect(screen.queryByTestId('discover-book-more')).toBeNull();
  });

  it('a long description is clamped with More, which expands to Less', () => {
    pretendOverflow(true);
    render(<BookDescription text="Long…" />);
    const more = screen.getByTestId('discover-book-more');
    expect(more).toHaveTextContent('More');
    expect(more).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(more);
    expect(screen.getByTestId('discover-book-description').className).not.toContain('--clamped');
    expect(screen.getByTestId('discover-book-more')).toHaveTextContent('Less');
    fireEvent.click(screen.getByTestId('discover-book-more'));
    expect(screen.getByTestId('discover-book-description').className).toContain('--clamped');
  });
});
