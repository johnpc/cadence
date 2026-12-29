import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { CardRow, DiscoverShelf } from './DiscoverShelf';

vi.mock('../../features/shell/useEffectiveOffline', () => ({ useEffectiveOffline: () => false }));

const ready = { isLoading: false, isError: false, refetch: vi.fn() };

describe('DiscoverShelf', () => {
  it('titles the section as a headline and renders its rows', () => {
    render(
      <DiscoverShelf
        title="Trending on Deezer"
        subtitle="Right now"
        state={ready}
        isEmpty={false}
        testId="shelf"
      >
        <CardRow label="Artists" testId="row">
          <p>card</p>
        </CardRow>
      </DiscoverShelf>,
    );
    const h2 = screen.getByRole('heading', { level: 2, name: 'Trending on Deezer' });
    expect(h2.className).toContain('cad-headline');
    expect(screen.getByText('Right now')).toBeInTheDocument();
    expect(screen.getByText('Artists').className).toContain('cad-kicker');
    expect(screen.getByTestId('row')).toContainElement(screen.getByText('card'));
  });

  it('shows the skeleton while loading, retry on error, and the empty copy', () => {
    const refetch = vi.fn();
    const { rerender } = render(
      <DiscoverShelf title="T" state={{ ...ready, isLoading: true }} isEmpty testId="shelf">
        <p>card</p>
      </DiscoverShelf>,
    );
    expect(screen.getByTestId('skeleton-shelf')).toBeInTheDocument();
    rerender(
      <DiscoverShelf
        title="T"
        state={{ isLoading: false, isError: true, refetch }}
        isEmpty
        testId="shelf"
      >
        <p>card</p>
      </DiscoverShelf>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(refetch).toHaveBeenCalled();
    rerender(
      <DiscoverShelf
        title="T"
        state={ready}
        isEmpty
        emptyTitle="Nothing new"
        emptyMessage="Soon."
        testId="shelf"
      >
        <p>card</p>
      </DiscoverShelf>,
    );
    expect(screen.getByTestId('load-empty')).toHaveTextContent('Nothing new');
    expect(screen.getByText('Soon.')).toBeInTheDocument();
  });

  it('hideWhenEmpty removes the whole section once it has loaded empty', () => {
    const { container } = render(
      <DiscoverShelf title="T" state={ready} isEmpty hideWhenEmpty testId="shelf">
        <p>card</p>
      </DiscoverShelf>,
    );
    expect(container).toBeEmptyDOMElement();
  });
});
