import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../lib/jellyfinFetch', () => ({ request: vi.fn() }));
import { request } from '../../lib/jellyfinFetch';
import { getBookScores } from './bookScoresApi';

describe('bookScoresApi', () => {
  beforeEach(() => {
    vi.mocked(request).mockReset();
  });

  it('reads the plugin scores endpoint', async () => {
    vi.mocked(request).mockResolvedValue({ UpdatedAt: null, Scores: [] });
    expect(await getBookScores()).toEqual({ UpdatedAt: null, Scores: [] });
    expect(request).toHaveBeenCalledWith('/Cadence/Books/Scores');
  });
});
