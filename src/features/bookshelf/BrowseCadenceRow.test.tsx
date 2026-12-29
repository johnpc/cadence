import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderWithProviders } from '../../test/renderWithProviders';
import { BrowseCadenceRow } from './BrowseCadenceRow';

describe('BrowseCadenceRow', () => {
  it('leads to the catalog with its count', () => {
    renderWithProviders(<BrowseCadenceRow count={42} />);
    const row = screen.getByTestId('bookshelf-browse-cadence');
    expect(row).toHaveTextContent('Browse everything on Cadence · 42 books');
    expect(row).toHaveAttribute('href', '/audiobooks/cadence');
  });
});
