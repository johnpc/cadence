// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { __resetOfflineShellWarm, warmOfflineShell } from './warmOfflineShell';

describe('warmOfflineShell', () => {
  beforeEach(() => __resetOfflineShellWarm());

  it('loads the chunks once', async () => {
    const load = vi.fn(() => Promise.resolve([]));
    await warmOfflineShell(load);
    await warmOfflineShell(load);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('tries again after a failed load (we were already offline)', async () => {
    const load = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue([]);
    await warmOfflineShell(load);
    await warmOfflineShell(load);
    await warmOfflineShell(load);
    expect(load).toHaveBeenCalledTimes(2);
  });
});
