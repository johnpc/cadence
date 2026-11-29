import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  clampRate,
  clampVolume,
  loadRates,
  loadVolume,
  saveRates,
  saveVolume,
} from './playbackPrefs';

describe('playbackPrefs', () => {
  afterEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('clampRate snaps to 0.25 steps within [0.5, 3] and rejects junk', () => {
    expect(clampRate(1.3)).toBe(1.25);
    expect(clampRate(1.4)).toBe(1.5);
    expect(clampRate(9)).toBe(3);
    expect(clampRate(0.1)).toBe(0.5);
    expect(clampRate(Number.NaN)).toBe(1);
    expect(clampRate(-2)).toBe(1);
  });

  it('clampVolume bounds to [0, 1]', () => {
    expect(clampVolume(2)).toBe(1);
    expect(clampVolume(-1)).toBe(0);
    expect(clampVolume(Number.NaN)).toBe(1);
  });

  it('volume defaults to 1, round-trips, and ignores junk', () => {
    expect(loadVolume()).toBe(1);
    saveVolume(0.4);
    expect(loadVolume()).toBe(0.4);
    localStorage.setItem('cadence.volume', '7');
    expect(loadVolume()).toBe(1);
  });

  it('rates default to 1 per kind, round-trip snapped, and ignore junk', () => {
    expect(loadRates()).toEqual({ music: 1, audiobook: 1 });
    saveRates({ music: 1.3, audiobook: 2 });
    expect(loadRates()).toEqual({ music: 1.25, audiobook: 2 });
    localStorage.setItem('cadence.playbackRate.music', 'fast');
    expect(loadRates()).toEqual({ music: 1, audiobook: 2 });
  });

  it('migrates the old single speed into the audiobook speed, music back to 1×', () => {
    // Before Nov 2026 one key drove everything; listeners had set it for books,
    // so books keep it and music stops being sped up. The old key is removed.
    localStorage.setItem('cadence.playbackRate', '1.5');
    expect(loadRates()).toEqual({ music: 1, audiobook: 1.5 });
    expect(localStorage.getItem('cadence.playbackRate')).toBeNull();
    expect(localStorage.getItem('cadence.playbackRate.audiobook')).toBe('1.5');
    expect(loadRates()).toEqual({ music: 1, audiobook: 1.5 });
  });

  it('a legacy key never overrides an audiobook speed already saved', () => {
    saveRates({ music: 1, audiobook: 2 });
    localStorage.setItem('cadence.playbackRate', '1.5');
    expect(loadRates()).toEqual({ music: 1, audiobook: 2 });
    expect(localStorage.getItem('cadence.playbackRate')).toBeNull();
  });

  it('survives storage that throws', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('denied');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('full');
    });
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new Error('denied');
    });
    expect(loadVolume()).toBe(1);
    expect(loadRates()).toEqual({ music: 1, audiobook: 1 });
    expect(() => saveVolume(0.5)).not.toThrow();
    expect(() => saveRates({ music: 1, audiobook: 1 })).not.toThrow();
  });
});
