import { renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { useBlurOnScroll } from './useBlurOnScroll';

function mountInput(wrapperClass: string) {
  const wrap = document.createElement('div');
  wrap.className = wrapperClass;
  const input = document.createElement('input');
  wrap.appendChild(input);
  document.body.appendChild(wrap);
  return input;
}

function scrollStart() {
  document.body.dispatchEvent(new CustomEvent('ionScrollStart', { bubbles: true }));
}

afterEach(() => {
  document.body.innerHTML = '';
});

describe('useBlurOnScroll', () => {
  it('blurs the focused search box when scrolling starts', () => {
    const input = mountInput('search__field');
    renderHook(() => useBlurOnScroll());
    input.focus();
    expect(document.activeElement).toBe(input);
    scrollStart();
    expect(document.activeElement).not.toBe(input);
  });

  it('leaves other focused fields alone', () => {
    const other = mountInput('somewhere-else');
    renderHook(() => useBlurOnScroll());
    other.focus();
    scrollStart();
    expect(document.activeElement).toBe(other);
  });

  it('stops listening after unmount', () => {
    const input = mountInput('search__field');
    const { unmount } = renderHook(() => useBlurOnScroll());
    unmount();
    input.focus();
    scrollStart();
    expect(document.activeElement).toBe(input);
  });
});
