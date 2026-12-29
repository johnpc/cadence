import { render, screen } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { LegacyRedirectGate } from './RequestsRedirect';
import { legacyRedirectTarget } from './legacyRedirect';

function Where() {
  const { pathname, search } = useLocation();
  return <p data-testid="where">{pathname + search}</p>;
}

describe('legacyRedirectTarget', () => {
  it('sends /requests (with its query) to /discover and leaves everything else alone', () => {
    expect(legacyRedirectTarget({ pathname: '/requests', search: '?q=boygenius' })).toEqual({
      pathname: '/discover',
      search: '?q=boygenius',
    });
    expect(legacyRedirectTarget({ pathname: '/requests/', search: '' })).toEqual({
      pathname: '/discover',
      search: '',
    });
    expect(legacyRedirectTarget({ pathname: '/discover', search: '?q=x' })).toBeNull();
    expect(legacyRedirectTarget({ pathname: '/home', search: '' })).toBeNull();
  });
});

describe('LegacyRedirectGate', () => {
  it('redirects /requests?q= to /discover?q= before rendering the shell', () => {
    render(
      <MemoryRouter initialEntries={['/requests?q=boygenius']}>
        <LegacyRedirectGate>
          <Where />
        </LegacyRedirectGate>
      </MemoryRouter>,
    );
    expect(screen.getByTestId('where')).toHaveTextContent('/discover?q=boygenius');
  });

  it('renders the shell untouched on a current address', () => {
    render(
      <MemoryRouter initialEntries={['/home']}>
        <LegacyRedirectGate>
          <Where />
        </LegacyRedirectGate>
      </MemoryRouter>,
    );
    expect(screen.getByTestId('where')).toHaveTextContent('/home');
  });
});
