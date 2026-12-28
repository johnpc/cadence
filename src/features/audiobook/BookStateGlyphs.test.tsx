import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { BookStateGlyphs } from './BookStateGlyphs';

describe('BookStateGlyphs', () => {
  it('renders nothing when there is no state to show', () => {
    render(<BookStateGlyphs wanted={false} downloadState="none" downloadFraction={0} />);
    expect(screen.queryByTestId('book-state-glyphs')).not.toBeInTheDocument();
  });

  it('shows the bookmark for a shortlisted book', () => {
    render(<BookStateGlyphs wanted downloadState="partial" downloadFraction={0.5} />);
    expect(screen.getByTestId('book-wanted-glyph')).toBeInTheDocument();
    expect(screen.queryByTestId('download-badge')).not.toBeInTheDocument(); // partial says nothing
  });

  it('shows the user’s stars when rated, labelled for a screen reader', () => {
    render(<BookStateGlyphs wanted={false} downloadState="none" downloadFraction={0} rating={4} />);
    const glyph = screen.getByTestId('book-rating-glyph');
    expect(glyph).toHaveTextContent('4');
    expect(glyph).toHaveAccessibleName('Your rating: 4 of 5');
  });

  it('shows the download badge when saved or in flight', () => {
    render(<BookStateGlyphs wanted={false} downloadState="downloading" downloadFraction={0.25} />);
    expect(screen.getByTestId('download-badge')).toHaveAttribute('data-status', 'downloading');
    expect(screen.getByText('25')).toBeInTheDocument();
  });
});
