import { screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('./bookScoresApi', () => ({ getBookScores: vi.fn() }));
vi.mock('../../lib/runtimeConfig', () => ({ bookScoresEnabled: vi.fn() }));
import { getBookScores } from './bookScoresApi';
import { bookScoresEnabled } from '../../lib/runtimeConfig';
import { useBookScore, useBookScores } from './useBookScores';
import { renderWithProviders } from '../../test/renderWithProviders';

const book = { book: { Id: 'p1' }, parts: [{ Id: 'p1' }] };

function Probe() {
  const score = useBookScore(book);
  const all = useBookScores();
  return (
    <span data-testid="probe">
      {score ? `${score.source}:${score.rating}` : 'none'}/{all.size}
    </span>
  );
}

afterEach(() => {
  vi.resetAllMocks();
});

describe('useBookScores', () => {
  it('fetches nothing and reports no score when the server has no scores feature', () => {
    vi.mocked(bookScoresEnabled).mockReturnValue(false);
    renderWithProviders(<Probe />);
    expect(screen.getByTestId('probe')).toHaveTextContent('none/0');
    expect(getBookScores).not.toHaveBeenCalled();
  });

  it('serves a book its score from the one shared query', async () => {
    vi.mocked(bookScoresEnabled).mockReturnValue(true);
    vi.mocked(getBookScores).mockResolvedValue({
      UpdatedAt: null,
      Scores: [{ ItemId: 'p1', Rating: 4.3, Count: 12345, Source: 'hardcover', Url: 'u' }],
    });
    renderWithProviders(<Probe />);
    expect(await screen.findByText('hardcover:4.3/1')).toBeInTheDocument();
    expect(getBookScores).toHaveBeenCalledTimes(1);
  });
});
