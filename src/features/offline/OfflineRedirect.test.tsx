import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, useLocation } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { OfflineRedirect, type OfflineKind } from './OfflineRedirect';

function Where() {
  const { pathname } = useLocation();
  return <div data-testid="where">{pathname}</div>;
}

const renderAt = (path: string, kind: OfflineKind, pattern: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Route exact path={pattern}>
        <OfflineRedirect kind={kind} />
      </Route>
      <Route path="/offline/:kind/:id">
        <Where />
      </Route>
    </MemoryRouter>,
  );

describe('OfflineRedirect', () => {
  it('sends a collection page to its offline group page', () => {
    renderAt('/album/al1', 'album', '/album/:id');
    expect(screen.getByTestId('where')).toHaveTextContent('/offline/album/al1');
  });

  it('keeps the id intact when it needs encoding', () => {
    renderAt('/playlist/album%3AUnknown', 'playlist', '/playlist/:id');
    expect(screen.getByTestId('where')).toHaveTextContent('/offline/playlist/album%3AUnknown');
  });

  it('routes a book to the offline audiobook group', () => {
    renderAt('/audiobook/bk', 'audiobook', '/audiobook/:id');
    expect(screen.getByTestId('where')).toHaveTextContent('/offline/audiobook/bk');
  });
});
