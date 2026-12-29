import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { BookRowTitle } from './BookRowTitle';

describe('BookRowTitle', () => {
  it('shows just the title when the row is not in a series', () => {
    render(<BookRowTitle title="Dune" position={null} />);
    expect(screen.getByText('Dune')).toBeInTheDocument();
    expect(screen.queryByTestId('book-position')).not.toBeInTheDocument();
  });

  it('leads with the position badge under a series heading', () => {
    render(<BookRowTitle title="Cibola Burn" position={4} />);
    expect(screen.getByTestId('book-position')).toHaveTextContent('#4');
    expect(screen.getByText('Cibola Burn')).toBeInTheDocument();
  });
});
