import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { StarRating } from './StarRating';

describe('StarRating', () => {
  it('is a radiogroup of five stars with the rating checked and lit', () => {
    render(<StarRating value={3} onChange={vi.fn()} />);
    const group = screen.getByRole('radiogroup', { name: 'Rate this book' });
    expect(group).toHaveAttribute('data-value', '3');
    const radios = screen.getAllByRole('radio');
    expect(radios).toHaveLength(5);
    expect(radios[2]).toHaveAttribute('aria-checked', 'true');
    expect(radios[2]).toHaveAccessibleName('3 stars');
    expect(radios[0]).toHaveAccessibleName('1 star');
    expect(radios[1]).toHaveClass('star-rating__star--lit');
    expect(radios[3]).not.toHaveClass('star-rating__star--lit');
  });

  it('tapping a star rates it; tapping the current rating clears it', async () => {
    const onChange = vi.fn();
    render(<StarRating value={3} onChange={onChange} />);
    await userEvent.click(screen.getByTestId('star-5'));
    expect(onChange).toHaveBeenCalledWith(5);
    await userEvent.click(screen.getByTestId('star-3'));
    expect(onChange).toHaveBeenCalledWith(0);
  });

  it('arrow keys move the rating and focus follows', () => {
    const onChange = vi.fn();
    render(<StarRating value={2} onChange={onChange} />);
    fireEvent.keyDown(screen.getByRole('radiogroup'), { key: 'ArrowRight' });
    expect(onChange).toHaveBeenCalledWith(3);
    expect(screen.getByTestId('star-3')).toHaveFocus();
    fireEvent.keyDown(screen.getByRole('radiogroup'), { key: 'Tab' });
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('only one star is in the tab order: the rating, or the first when unrated', () => {
    const { rerender } = render(<StarRating value={4} onChange={vi.fn()} />);
    expect(screen.getByTestId('star-4')).toHaveAttribute('tabindex', '0');
    expect(screen.getByTestId('star-1')).toHaveAttribute('tabindex', '-1');
    rerender(<StarRating value={0} onChange={vi.fn()} />);
    expect(screen.getByTestId('star-1')).toHaveAttribute('tabindex', '0');
  });

  it('disables every star while busy', () => {
    render(<StarRating value={0} onChange={vi.fn()} disabled />);
    for (const r of screen.getAllByRole('radio')) expect(r).toBeDisabled();
  });
});
