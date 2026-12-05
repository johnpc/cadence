import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { LetterRail } from './LetterRail';
import { LETTERS } from './letterIndex';

const available = new Set(['B', 'D']);

/** jsdom has no PointerEvent, and RTL's pointer helpers then drop the
 * coordinates — so fire a MouseEvent under the pointer event's name. */
const pointer = (el: Element, type: string, init: MouseEventInit) =>
  fireEvent(el, new MouseEvent(type, { bubbles: true, ...init }));

describe('LetterRail', () => {
  it('renders every letter, dimming the ones with no books', () => {
    render(<LetterRail available={available} onJump={vi.fn()} />);
    const letters = screen.getAllByTestId('letter-rail-letter');
    expect(letters).toHaveLength(LETTERS.length);
    expect(letters[1]).toHaveAttribute('aria-disabled', 'false');
    expect(letters[0]).toHaveAttribute('aria-disabled', 'true');
    expect(screen.getByLabelText('Numbers and symbols')).toBeInTheDocument();
  });

  it('jumps to a tapped letter once, not twice (pointer + click)', () => {
    const onJump = vi.fn();
    render(<LetterRail available={available} onJump={onJump} />);
    const rail = screen.getByTestId('letter-rail');
    rail.getBoundingClientRect = () =>
      ({ top: 0, height: LETTERS.length * 10, bottom: LETTERS.length * 10 }) as DOMRect;
    rail.setPointerCapture = vi.fn();
    // y=35 → index 3 → 'D'
    pointer(rail, 'pointerdown', { clientY: 35, buttons: 1 });
    fireEvent.click(screen.getAllByTestId('letter-rail-letter')[3]);
    expect(onJump).toHaveBeenCalledTimes(1);
    expect(onJump).toHaveBeenCalledWith('D');
    expect(screen.getByTestId('letter-rail-hint')).toHaveTextContent('D');
    pointer(rail, 'pointerup', {});
    expect(screen.queryByTestId('letter-rail-hint')).not.toBeInTheDocument();
  });

  it('sweeps letters while dragging, ignoring a hover with no button down', () => {
    const onJump = vi.fn();
    render(<LetterRail available={new Set(LETTERS)} onJump={onJump} />);
    const rail = screen.getByTestId('letter-rail');
    rail.getBoundingClientRect = () =>
      ({ top: 0, height: LETTERS.length * 10, bottom: LETTERS.length * 10 }) as DOMRect;
    rail.setPointerCapture = vi.fn();
    pointer(rail, 'pointerdown', { clientY: 5, buttons: 1 });
    pointer(rail, 'pointermove', { clientY: 25, buttons: 1 });
    pointer(rail, 'pointermove', { clientY: 45, buttons: 0 });
    expect(onJump.mock.calls.map((c) => c[0])).toEqual(['A', 'C']);
    pointer(rail, 'pointercancel', {});
    expect(screen.queryByTestId('letter-rail-hint')).not.toBeInTheDocument();
  });

  it('a keyboard activation on an empty letter lands on the nearest letter with books', async () => {
    const onJump = vi.fn();
    render(<LetterRail available={available} onJump={onJump} />);
    screen.getAllByTestId('letter-rail-letter')[2].focus(); // 'C'
    await userEvent.keyboard('{Enter}');
    expect(onJump).toHaveBeenCalledWith('D');
  });

  it('does nothing when no letter has books', async () => {
    const onJump = vi.fn();
    render(<LetterRail available={new Set()} onJump={onJump} />);
    await userEvent.click(screen.getAllByTestId('letter-rail-letter')[0]);
    expect(onJump).not.toHaveBeenCalled();
  });
});
