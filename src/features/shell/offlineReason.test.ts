import { describe, expect, it } from 'vitest';
import { offlineReason } from './offlineReason';

describe('offlineReason', () => {
  it('is null while reachable or still pending', () => {
    expect(offlineReason(false, 'online')).toBeNull();
    expect(offlineReason(false, 'pending')).toBeNull();
  });

  it('is unreachable when the server is confirmed down', () => {
    expect(offlineReason(false, 'offline')).toBe('unreachable');
  });

  it('is forced whenever the preference is on, whatever the connection', () => {
    expect(offlineReason(true, 'online')).toBe('forced');
    expect(offlineReason(true, 'offline')).toBe('forced');
    expect(offlineReason(true, 'pending')).toBe('forced');
  });
});
