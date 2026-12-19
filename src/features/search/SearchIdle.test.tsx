import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { SearchIdle } from './SearchIdle';
import { renderWithProviders } from '../../test/renderWithProviders';

const props = { recents: [], onClear: vi.fn(), onRemove: vi.fn() };

describe('SearchIdle', () => {
  it('shows recent searches and the genre grid online', () => {
    renderWithProviders(<SearchIdle {...props} offline={false} />);
    expect(screen.getByTestId('search-idle')).toBeInTheDocument();
    expect(screen.getByTestId('genre-tiles')).toBeInTheDocument();
    expect(screen.queryByTestId('search-offline-idle')).not.toBeInTheDocument();
  });

  it('replaces the genre grid with the downloads note in Offline mode', () => {
    renderWithProviders(<SearchIdle {...props} offline />);
    expect(screen.getByTestId('search-offline-idle')).toHaveTextContent(/downloaded/);
    expect(screen.queryByTestId('genre-tiles')).not.toBeInTheDocument();
  });
});
