import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('./OfflineTile', () => ({
  OfflineTile: ({ group, kind }: { group: { title: string }; kind: string }) => (
    <div data-testid="offline-tile">
      {kind}:{group.title}
    </div>
  ),
}));
import { OfflineShelf } from './OfflineShelf';
import { renderWithProviders } from '../../test/renderWithProviders';
import type { OfflineGroup } from './offlineGroups';

const group = (id: string): OfflineGroup => ({
  id,
  title: id,
  subtitle: '',
  tracks: [],
  art: { Id: id } as never,
  round: false,
});

describe('OfflineShelf', () => {
  it('renders nothing when there are no items', () => {
    const { container } = renderWithProviders(<OfflineShelf title="Albums" items={[]} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('renders a titled row of tiles with a Show all link', () => {
    renderWithProviders(
      <OfflineShelf
        title="Albums"
        items={[
          { kind: 'album', group: group('Dune') },
          { kind: 'album', group: group('Arrival') },
        ]}
        seeAllHref="/library?section=albums"
        testId="offline-albums-shelf"
      />,
    );
    expect(screen.getByTestId('offline-albums-shelf')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Albums' })).toBeInTheDocument();
    expect(screen.getAllByTestId('offline-tile').map((t) => t.textContent)).toEqual([
      'album:Dune',
      'album:Arrival',
    ]);
    expect(screen.getByTestId('shelf-see-all')).toHaveAttribute('href', '/library?section=albums');
  });

  it('omits Show all when no href is given', () => {
    renderWithProviders(
      <OfflineShelf title="Jump back in" items={[{ kind: 'artist', group: group('x') }]} />,
    );
    expect(screen.queryByTestId('shelf-see-all')).not.toBeInTheDocument();
  });
});
