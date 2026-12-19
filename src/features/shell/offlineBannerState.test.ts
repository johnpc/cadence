import { describe, expect, it } from 'vitest';
import { offlineBannerState } from './offlineBannerState';

describe('offlineBannerState', () => {
  it('is hidden while reachable or still pending', () => {
    expect(offlineBannerState(false, 'online')).toBe('hidden');
    expect(offlineBannerState(false, 'pending')).toBe('hidden');
  });

  it('is an outage when the server is confirmed unreachable', () => {
    expect(offlineBannerState(false, 'offline')).toBe('outage');
  });

  it('is offline-mode whenever the preference is on, whatever the connection', () => {
    expect(offlineBannerState(true, 'online')).toBe('offline-mode');
    expect(offlineBannerState(true, 'offline')).toBe('offline-mode');
    expect(offlineBannerState(true, 'pending')).toBe('offline-mode');
  });
});
