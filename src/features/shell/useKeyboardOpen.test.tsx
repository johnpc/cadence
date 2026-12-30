import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useKeyboardOpen } from './useKeyboardOpen';

function fire(name: string) {
  act(() => {
    window.dispatchEvent(new CustomEvent(name));
  });
}

describe('useKeyboardOpen', () => {
  it('starts closed', () => {
    const { result } = renderHook(() => useKeyboardOpen());
    expect(result.current).toBe(false);
  });

  it('opens on the native will-show event and closes on will-hide', () => {
    const { result } = renderHook(() => useKeyboardOpen());
    fire('keyboardWillShow');
    expect(result.current).toBe(true);
    fire('keyboardWillHide');
    expect(result.current).toBe(false);
  });

  it("opens and closes on Ionic's re-broadcast web events", () => {
    const { result } = renderHook(() => useKeyboardOpen());
    fire('ionKeyboardDidShow');
    expect(result.current).toBe(true);
    fire('ionKeyboardDidHide');
    expect(result.current).toBe(false);
  });

  it('stops listening after unmount', () => {
    const { result, unmount } = renderHook(() => useKeyboardOpen());
    unmount();
    fire('keyboardWillShow');
    expect(result.current).toBe(false);
  });
});
