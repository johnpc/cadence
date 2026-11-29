import { describe, expect, it, vi } from 'vitest';

const ctl = vi.hoisted(() => ({
  castTrack: vi.fn().mockResolvedValue(undefined),
  castToggle: vi.fn().mockResolvedValue(undefined),
  castSeek: vi.fn().mockResolvedValue(undefined),
  stopCast: vi.fn().mockResolvedValue(undefined),
}));
vi.mock('./castController', () => ctl);
vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => true } }));
import { castSeek, castToggle, castTrack, isCastAvailable, stopCast } from './castActions';

describe('castActions', () => {
  it('offers cast on native', () => {
    expect(isCastAvailable()).toBe(true);
  });

  it('forwards every action to the lazily loaded controller', async () => {
    const track = { Id: 't', Name: 'Song', Type: 'Audio' as const };
    await castTrack(track);
    await castToggle();
    await castSeek(42);
    await stopCast();
    expect(ctl.castTrack).toHaveBeenCalledWith(track);
    expect(ctl.castToggle).toHaveBeenCalledOnce();
    expect(ctl.castSeek).toHaveBeenCalledWith(42);
    expect(ctl.stopCast).toHaveBeenCalledOnce();
  });
});
