import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { DiscoverPrompt } from './DiscoverPrompt';

function renderPrompt(query: string, show: boolean, target?: 'music' | 'books') {
  return render(
    <MemoryRouter>
      <DiscoverPrompt query={query} show={show} target={target} />
    </MemoryRouter>,
  );
}

afterEach(() => {
  delete window.__CADENCE_CONFIG__;
});

describe('DiscoverPrompt', () => {
  it('reads "Not on Cadence? Add it" and deep-links into Discover with the query', () => {
    window.__CADENCE_CONFIG__ = { deezerImport: true };
    renderPrompt('boygenius', true);
    expect(screen.getByTestId('search-discover-prompt')).toHaveTextContent('Not on Cadence?');
    const cta = screen.getByTestId('search-discover-cta');
    expect(cta).toHaveTextContent('Add it');
    expect(cta).toHaveAttribute('href', '/discover?q=boygenius');
    expect(cta).toHaveAccessibleName('Add “boygenius” to Cadence');
  });

  it('renders nothing when the search was not empty, the query is blank, or Discover is off', () => {
    window.__CADENCE_CONFIG__ = { lidarrProxy: true };
    renderPrompt('boygenius', false);
    expect(screen.queryByTestId('search-discover-prompt')).toBeNull();
    renderPrompt('   ', true);
    expect(screen.queryByTestId('search-discover-prompt')).toBeNull();
    delete window.__CADENCE_CONFIG__;
    renderPrompt('boygenius', true);
    expect(screen.queryByTestId('search-discover-prompt')).toBeNull();
  });

  it('the books target needs book discovery and deep-links into Discover books', () => {
    window.__CADENCE_CONFIG__ = { deezerImport: true }; // music on, books off
    renderPrompt('dune', true, 'books');
    expect(screen.queryByTestId('search-discover-prompt')).toBeNull();
    window.__CADENCE_CONFIG__ = { bookDiscover: true };
    renderPrompt('dune messiah', true, 'books');
    expect(screen.getByTestId('search-discover-cta')).toHaveAttribute(
      'href',
      '/discover/books?q=dune%20messiah',
    );
  });
});
