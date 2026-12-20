import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('./jellyfinFetch', () => ({ request: vi.fn() }));
import { request } from './jellyfinFetch';
import { probeServer } from './reachabilityProbe';

afterEach(() => {
  vi.clearAllMocks();
});

describe('probeServer', () => {
  it('is true when the public info endpoint answers', async () => {
    vi.mocked(request).mockResolvedValueOnce({});
    expect(await probeServer()).toBe(true);
    expect(request).toHaveBeenCalledWith('/System/Info/Public');
  });

  it('is false (never throws) when it does not', async () => {
    vi.mocked(request).mockRejectedValueOnce(new Error('timeout'));
    expect(await probeServer()).toBe(false);
  });
});
