// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { readLiveProgress, registerLiveProgress } from './liveProgress';

describe('liveProgress', () => {
  it('reads a pending zero until a reader is registered, then the live value, then zero again', () => {
    expect(readLiveProgress()).toEqual({ position: 0, duration: 0, phase: 'pending' });
    const off = registerLiveProgress(() => ({ position: 42, duration: 300, phase: 'known' }));
    expect(readLiveProgress().position).toBe(42);
    off();
    expect(readLiveProgress().phase).toBe('pending');
  });
});
