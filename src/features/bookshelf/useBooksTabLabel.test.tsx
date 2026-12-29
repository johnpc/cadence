import { renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { markConfigHydrated } from '../../lib/pluginConfigHydration';
import { booksTabLabel, useBooksTabLabel } from './useBooksTabLabel';

afterEach(() => {
  window.__CADENCE_CONFIG__ = {};
});

describe('booksTabLabel', () => {
  it('says Your Bookshelf only when the server keeps one', () => {
    expect(booksTabLabel(false)).toBe('Books');
    expect(booksTabLabel(true)).toBe('Your Bookshelf');
  });

  it('the hook reads the plugin flag', () => {
    markConfigHydrated();
    expect(renderHook(() => useBooksTabLabel()).result.current).toBe('Books');
    window.__CADENCE_CONFIG__ = { bookShelf: true };
    expect(renderHook(() => useBooksTabLabel()).result.current).toBe('Your Bookshelf');
  });
});
