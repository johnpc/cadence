import { describe, expect, it } from 'vitest';
import { isPhoneViewport, sheetModalProps } from './sheetLayout';

describe('sheetLayout', () => {
  it('reads the viewport through matchMedia, defaulting to desktop without it', () => {
    expect(isPhoneViewport(undefined)).toBe(false);
    expect(isPhoneViewport(() => ({ matches: true }))).toBe(true);
    expect(isPhoneViewport((q) => ({ matches: q === '(max-width: 899px)' }))).toBe(true);
    expect(isPhoneViewport(() => ({ matches: false }))).toBe(false);
  });

  it('a phone gets a full-height bottom sheet; desktop the default dialog', () => {
    expect(sheetModalProps(true)).toEqual({ initialBreakpoint: 1, breakpoints: [0, 1] });
    expect(sheetModalProps(false)).toEqual({});
  });
});
