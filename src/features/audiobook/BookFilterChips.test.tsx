import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { BookFilterChips } from './BookFilterChips';

const renderChips = (over: Partial<Parameters<typeof BookFilterChips>[0]> = {}) => {
  const props = {
    filter: 'all' as const,
    onChange: vi.fn(),
    readAlongAvailable: true,
    hideFinished: false,
    onHideFinished: vi.fn(),
    ...over,
  };
  render(<BookFilterChips {...props} />);
  return props;
};

describe('BookFilterChips', () => {
  it('shows Read along only when a bridge has books ready', () => {
    renderChips({ readAlongAvailable: false });
    expect(screen.queryByTestId('book-filter-readalong')).not.toBeInTheDocument();
    expect(screen.getByTestId('book-filter-all')).toBeInTheDocument();
    expect(screen.getByTestId('book-filter-wanted')).toBeInTheDocument();
    expect(screen.getByTestId('book-filter-hide-finished')).toBeInTheDocument();
  });

  it('selects the Want to read view', async () => {
    const p = renderChips({ readAlongAvailable: false });
    await userEvent.click(screen.getByTestId('book-filter-wanted'));
    expect(p.onChange).toHaveBeenCalledWith('wanted');
  });

  it('selects a read-along filter', async () => {
    const p = renderChips();
    expect(screen.getByTestId('book-filter-all')).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(screen.getByTestId('book-filter-readalong'));
    expect(p.onChange).toHaveBeenCalledWith('readalong');
  });

  it('selects the Reading view', async () => {
    const p = renderChips({ readAlongAvailable: false });
    await userEvent.click(screen.getByTestId('book-filter-reading'));
    expect(p.onChange).toHaveBeenCalledWith('reading');
  });

  it('selects the Finished view', async () => {
    const p = renderChips({ readAlongAvailable: false });
    await userEvent.click(screen.getByTestId('book-filter-finished'));
    expect(p.onChange).toHaveBeenCalledWith('finished');
  });

  it('hides the pointless Hide finished toggle in the Finished view', () => {
    renderChips({ filter: 'finished', hideFinished: true });
    expect(screen.getByTestId('book-filter-finished')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByTestId('book-filter-hide-finished')).not.toBeInTheDocument();
  });

  it('toggles Hide finished', async () => {
    const p = renderChips({ hideFinished: true });
    const chip = screen.getByTestId('book-filter-hide-finished');
    expect(chip).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(chip);
    expect(p.onHideFinished).toHaveBeenCalledWith(false);
  });
});
