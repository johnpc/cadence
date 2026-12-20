import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../lib/reachabilityProbe', () => ({ probeServer: vi.fn(() => Promise.resolve(true)) }));
import { probeServer } from '../../lib/reachabilityProbe';
import { OfflineBanner } from './OfflineBanner';
import { markReachable, markUnreachable, __resetReachability } from '../../lib/reachabilityStore';
import { writeForceOffline } from '../settings/forceOfflineStore';

const renderBanner = () =>
  render(
    <MemoryRouter>
      <OfflineBanner />
    </MemoryRouter>,
  );

afterEach(() => {
  __resetReachability();
  localStorage.clear();
  vi.clearAllMocks();
});

describe('OfflineBanner', () => {
  it('renders nothing before reachability is confirmed offline (launch/pending)', () => {
    renderBanner();
    expect(screen.queryByTestId('offline-banner')).not.toBeInTheDocument();
  });

  it('renders nothing once the server is reachable', () => {
    renderBanner();
    act(() => markReachable());
    expect(screen.queryByTestId('offline-banner')).not.toBeInTheDocument();
  });

  it('says the server is unreachable and offers a Retry that probes it', async () => {
    renderBanner();
    act(() => markUnreachable());
    const banner = screen.getByTestId('offline-banner');
    expect(banner).toHaveAttribute('data-reason', 'unreachable');
    expect(banner).toHaveTextContent(/you’re offline/i);
    await userEvent.click(screen.getByTestId('offline-retry'));
    expect(probeServer).toHaveBeenCalledTimes(1);
  });

  it('says Offline mode is on, with the way back to Settings, even while reachable', () => {
    writeForceOffline(true);
    renderBanner();
    act(() => markReachable());
    const banner = screen.getByTestId('offline-banner');
    expect(banner).toHaveAttribute('data-reason', 'forced');
    expect(banner).toHaveTextContent(/offline mode is on/i);
    expect(screen.getByTestId('offline-settings-link')).toHaveAttribute('href', '/settings');
    expect(screen.queryByTestId('offline-retry')).not.toBeInTheDocument();
  });

  it('appears when a request fails and clears once one succeeds again', () => {
    renderBanner();
    act(() => markReachable());
    expect(screen.queryByTestId('offline-banner')).not.toBeInTheDocument();
    act(() => markUnreachable());
    expect(screen.getByTestId('offline-banner')).toBeInTheDocument();
    act(() => markReachable());
    expect(screen.queryByTestId('offline-banner')).not.toBeInTheDocument();
  });
});
