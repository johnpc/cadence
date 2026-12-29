import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { BookGrabBanner } from './BookGrabBanner';

describe('BookGrabBanner', () => {
  it('renders nothing while BookGrab is ready or unknown', () => {
    const { rerender } = render(<BookGrabBanner status={undefined} />);
    expect(screen.queryByTestId('bookgrab-banner')).toBeNull();
    rerender(<BookGrabBanner status={{ State: 'Ready', Message: 'ok', Hint: null }} />);
    expect(screen.queryByTestId('bookgrab-banner')).toBeNull();
  });

  it('says what is wrong, in BookGrab’s words, as an alert', () => {
    render(
      <BookGrabBanner
        status={{
          State: 'SessionProblem',
          Message: 'BookGrab has no MyAnonamouse session',
          Hint: 'Refresh the cookie.',
        }}
      />,
    );
    const banner = screen.getByTestId('bookgrab-banner');
    expect(banner).toHaveAttribute('role', 'alert');
    expect(banner).toHaveAttribute('data-state', 'SessionProblem');
    expect(banner).toHaveTextContent(
      'Book downloads aren’t working right now — BookGrab has no MyAnonamouse session. Refresh the cookie.',
    );
  });
});
