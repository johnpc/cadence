// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import {
  forgetProgressCleared,
  isProgressCleared,
  noteProgressCleared,
  settleProgressCleared,
} from './progressGuard';

describe('progressGuard', () => {
  it('repeats a noted clear once, when the session settles', async () => {
    const again = vi.fn(async () => undefined);
    noteProgressCleared('a', again);
    expect(isProgressCleared('a')).toBe(true);
    await settleProgressCleared('a');
    await settleProgressCleared('a');
    expect(again).toHaveBeenCalledOnce();
    expect(isProgressCleared('a')).toBe(false);
  });

  it('does nothing for a forgotten note, and swallows a failed repeat', async () => {
    const again = vi.fn(() => Promise.reject(new Error('offline')));
    noteProgressCleared('a', again);
    forgetProgressCleared('a');
    await settleProgressCleared('a');
    expect(again).not.toHaveBeenCalled();
    noteProgressCleared('a', again);
    await expect(settleProgressCleared('a')).resolves.toBeUndefined();
  });
});
