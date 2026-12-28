import { describe, expect, it } from 'vitest';
import { starKeyTarget } from './starKeys';

describe('starKeyTarget', () => {
  it('steps with the arrows, clamped to 1–5', () => {
    expect(starKeyTarget('ArrowRight', 3)).toBe(4);
    expect(starKeyTarget('ArrowUp', 5)).toBe(5);
    expect(starKeyTarget('ArrowLeft', 1)).toBe(1);
    expect(starKeyTarget('ArrowDown', 4)).toBe(3);
  });
  it('starts at one star from unrated, jumps with Home/End, ignores other keys', () => {
    expect(starKeyTarget('ArrowRight', 0)).toBe(1);
    expect(starKeyTarget('ArrowLeft', 0)).toBe(1);
    expect(starKeyTarget('Home', 4)).toBe(1);
    expect(starKeyTarget('End', 2)).toBe(5);
    expect(starKeyTarget('Enter', 2)).toBeNull();
  });
});
