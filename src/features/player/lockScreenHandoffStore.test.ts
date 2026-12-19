import { beforeEach, describe, expect, it } from 'vitest';
import { lockScreenHandoff } from './lockScreenHandoffStore';

beforeEach(() => localStorage.clear());

describe('lockScreenHandoff', () => {
  it('is on by default and remembers being switched off', () => {
    expect(lockScreenHandoff.get()).toBe(true);
    lockScreenHandoff.set(false);
    expect(lockScreenHandoff.get()).toBe(false);
    expect(localStorage.getItem('cadence.lockscreen.handoff')).toBe('off');
    lockScreenHandoff.set(true);
    expect(lockScreenHandoff.get()).toBe(true);
  });
});
