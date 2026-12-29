import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { CoverageTracks } from './CoverageTracks';

describe('CoverageTracks', () => {
  it('numbers every song and marks it On Cadence or Syncs in later', () => {
    render(
      <CoverageTracks
        tracks={[
          { Title: 'A', Artist: 'X', Album: 'Al', Availability: 'OnCadence', ItemId: '1' },
          { Title: 'B', Artist: 'Y', Album: null, Availability: 'NotOnCadence', ItemId: null },
        ]}
      />,
    );
    const rows = screen.getAllByTestId('discover-track');
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveAttribute('data-availability', 'OnCadence');
    expect(rows[0]).toHaveTextContent('1');
    expect(screen.getByText('X · Al')).toBeInTheDocument();
    expect(screen.getByText('Y')).toBeInTheDocument();
    const marks = screen.getAllByTestId('discover-track-mark');
    expect(marks[0]).toHaveTextContent('On Cadence');
    expect(marks[0].className).toContain('dtrack__mark--on');
    expect(marks[1]).toHaveTextContent('Syncs in later');
    expect(marks[1].className).toContain('dtrack__mark--later');
  });
});
