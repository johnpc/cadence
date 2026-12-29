import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { DiscoverCard } from './DiscoverCard';

const copy = { kicker: 'Trending on Deezer', status: 'Not on Cadence yet', action: null };

describe('DiscoverCard', () => {
  it('shows kicker, title, status and the one action; the title opens', () => {
    const onOpen = vi.fn();
    const onAction = vi.fn();
    render(
      <DiscoverCard
        kind="artist"
        title="Ada Vance"
        art={null}
        copy={{ ...copy, action: { kind: 'add', label: 'Add to Cadence' } }}
        availability="NotOnCadence"
        onOpen={onOpen}
        onAction={onAction}
      />,
    );
    expect(screen.getByTestId('discover-kicker')).toHaveTextContent('Trending on Deezer');
    expect(screen.getByTestId('discover-status')).toHaveTextContent('Not on Cadence yet');
    const action = screen.getByTestId('discover-action');
    expect(action).toHaveTextContent('Add to Cadence');
    expect(action).toHaveAttribute('data-action', 'add');
    expect(action.className).toContain('dcard__action--primary');
    fireEvent.click(action);
    fireEvent.click(screen.getByTestId('discover-card-open'));
    expect(onAction).toHaveBeenCalledOnce();
    expect(onOpen).toHaveBeenCalledOnce();
    // No picture → a lettered tile.
    expect(screen.getByText('A')).toBeInTheDocument();
  });

  it('renders Open/Play as a secondary button and a plain title without onOpen', () => {
    render(
      <DiscoverCard
        kind="album"
        title="Saltwater"
        subtitle="The Tidal Room"
        art="http://img/x.jpg"
        copy={{ ...copy, action: { kind: 'play', label: 'Play' } }}
      />,
    );
    expect(screen.getByTestId('discover-action').className).not.toContain('--primary');
    expect(screen.getByTestId('discover-card-title')).toHaveTextContent('Saltwater');
    expect(screen.getByText('The Tidal Room')).toBeInTheDocument();
    const img = document.querySelector('img.dcard__art') as HTMLImageElement;
    expect(img).toHaveAttribute('src', 'http://img/x.jpg');
    fireEvent.error(img); // a broken picture falls back to the lettered tile
    expect(screen.getByText('S')).toBeInTheDocument();
  });

  it('while busy the button is disabled and says so', () => {
    render(
      <DiscoverCard
        kind="artist"
        title="Ada Vance"
        art={null}
        copy={{ ...copy, action: { kind: 'add', label: 'Add to Cadence' } }}
        busy
      />,
    );
    expect(screen.getByTestId('discover-action')).toBeDisabled();
    expect(screen.getByTestId('discover-action')).toHaveTextContent('Working…');
  });

  it('Being added with no action shows the pulsing badge; otherwise nothing', () => {
    const { rerender } = render(
      <DiscoverCard
        kind="artist"
        title="Ada Vance"
        art={null}
        copy={copy}
        availability="BeingAdded"
      />,
    );
    expect(screen.getByTestId('discover-badge')).toHaveTextContent('On its way');
    expect(screen.queryByTestId('discover-action')).toBeNull();
    rerender(
      <DiscoverCard
        kind="artist"
        title="Ada Vance"
        art={null}
        copy={copy}
        availability="NotOnCadence"
      />,
    );
    expect(screen.queryByTestId('discover-badge')).toBeNull();
    expect(screen.getByTestId('discover-card')).toHaveAttribute(
      'data-availability',
      'NotOnCadence',
    );
  });

  it('a book card shows its meta line and can hold a disabled action', () => {
    const onAction = vi.fn();
    render(
      <DiscoverCard
        kind="book"
        title="The Salt Road"
        subtitle="Mira Castellan"
        meta="★ 4.4 · 16k readers"
        art={null}
        copy={{ ...copy, action: { kind: 'add', label: 'Can’t add right now' } }}
        availability="NotOnCadence"
        disabled
        onAction={onAction}
      />,
    );
    expect(screen.getByTestId('discover-card')).toHaveAttribute('data-kind', 'book');
    expect(screen.getByTestId('discover-meta')).toHaveTextContent('★ 4.4 · 16k readers');
    const action = screen.getByTestId('discover-action');
    expect(action).toBeDisabled();
    expect(action).toHaveTextContent('Can’t add right now'); // not "Working…": it is not busy
    fireEvent.click(action);
    expect(onAction).not.toHaveBeenCalled();
  });
});
