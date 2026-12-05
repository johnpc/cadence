import { afterEach, describe, expect, it } from 'vitest';
import { hideFinishedStore } from './hideFinishedStore';

afterEach(() => localStorage.clear());

describe('hideFinishedStore', () => {
  it('defaults to off and remembers on', () => {
    expect(hideFinishedStore.get()).toBe(false);
    hideFinishedStore.set(true);
    expect(localStorage.getItem('cadence.books.hideFinished')).toBe('on');
    expect(hideFinishedStore.get()).toBe(true);
    hideFinishedStore.set(false);
    expect(localStorage.getItem('cadence.books.hideFinished')).toBe('off');
  });

  it('reads junk as off', () => {
    localStorage.setItem('cadence.books.hideFinished', 'yes');
    expect(hideFinishedStore.get()).toBe(false);
  });
});
