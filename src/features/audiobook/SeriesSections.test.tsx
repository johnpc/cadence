import { screen, within } from '@testing-library/react';
import { useEffect, useRef } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// Ionic's page lifecycle never fires in jsdom; stand in with "did enter" = mounted.
vi.mock('@ionic/react', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@ionic/react')>()),
  // Ionic fires it once per page entry (deps only refresh the callback), so the
  // stand-in fires once on mount with the latest callback.
  useIonViewDidEnter: (cb: () => void) => {
    const latest = useRef(cb);
    latest.current = cb;
    useEffect(() => latest.current(), []);
  },
}));
import { SeriesSections } from './SeriesSections';
import { renderWithProviders, stubPlayer } from '../../test/renderWithProviders';
import { resolveSeries } from './seriesIndex';
import type { Book } from './groupBooks';
import type { JellyfinItem } from '../../lib/jellyfinTypes';

const mk = (id: string, title: string): Book => ({
  id,
  title,
  book: { Id: id, Name: title, Type: 'AudioBook', AlbumArtist: 'Author' } as JellyfinItem,
  parts: [{ Id: id, Name: title, Type: 'AudioBook' } as JellyfinItem],
});
const books = [
  mk('e4', 'Cibola Burn (The Expanse, Book 4)'),
  mk('b', 'Beloved'),
  mk('e1', 'Leviathan Wakes (The Expanse, Book 1)'),
  mk('d', 'Dune'),
];
const parseOnly = (b: Book) => resolveSeries(b, null);

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn();
});

describe('SeriesSections', () => {
  it('groups series members in reading order with badges and short titles, standalone last', () => {
    renderWithProviders(<SeriesSections books={books} seriesOf={parseOnly} />, {
      player: stubPlayer(),
    });
    const sections = screen.getAllByTestId('series-section');
    expect(sections).toHaveLength(1);
    expect(within(sections[0]).getByTestId('series-section-name')).toHaveTextContent('The Expanse');
    expect(within(sections[0]).getByTestId('series-section-count')).toHaveTextContent(
      '2 of 4 in your library',
    );
    const rows = within(sections[0]).getAllByTestId('book-row');
    expect(rows.map((r) => within(r).getByTestId('book-position').textContent)).toEqual([
      '#1',
      '#4',
    ]);
    expect(rows[0]).toHaveTextContent('Leviathan Wakes');
    expect(rows[0]).not.toHaveTextContent('The Expanse, Book 1');
    const standalone = screen.getByTestId('series-standalone');
    expect(
      within(standalone)
        .getAllByTestId('book-row')
        .map((r) => r.textContent),
    ).toEqual([expect.stringContaining('Beloved'), expect.stringContaining('Dune')]);
    expect(within(standalone).queryByTestId('book-position')).not.toBeInTheDocument();
  });

  it('scrolls the focused series into view (case-insensitively) and reports it consumed', () => {
    const onFocused = vi.fn();
    const { rerender } = renderWithProviders(
      <SeriesSections
        books={books}
        seriesOf={parseOnly}
        focus="the expanse"
        onFocused={onFocused}
      />,
      { player: stubPlayer() },
    );
    const section = document.querySelector('[data-series-section="The Expanse"]');
    expect(section?.scrollIntoView).toHaveBeenCalledWith({ block: 'start' });
    expect(onFocused).toHaveBeenCalledTimes(1);
    vi.mocked(Element.prototype.scrollIntoView).mockClear();
    onFocused.mockClear();
    rerender(
      <SeriesSections books={books} seriesOf={parseOnly} focus="Nope" onFocused={onFocused} />,
    );
    expect(Element.prototype.scrollIntoView).not.toHaveBeenCalled();
    expect(onFocused).not.toHaveBeenCalled();
  });

  it('consumes a cold deep-link focus once the library arrives after the page entered', () => {
    const onFocused = vi.fn();
    const { rerender } = renderWithProviders(
      <SeriesSections books={[]} seriesOf={parseOnly} focus="The Expanse" onFocused={onFocused} />,
      { player: stubPlayer() },
    );
    expect(onFocused).not.toHaveBeenCalled(); // nothing to land on yet
    rerender(
      <SeriesSections
        books={books}
        seriesOf={parseOnly}
        focus="The Expanse"
        onFocused={onFocused}
      />,
    );
    expect(Element.prototype.scrollIntoView).toHaveBeenCalled();
    expect(onFocused).toHaveBeenCalledTimes(1);
  });

  it('renders no standalone section when every book is in a series', () => {
    renderWithProviders(<SeriesSections books={[books[0], books[2]]} seriesOf={parseOnly} />, {
      player: stubPlayer(),
    });
    expect(screen.queryByTestId('series-standalone')).not.toBeInTheDocument();
  });
});
