import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const isNativePlatform = vi.hoisted(() => vi.fn(() => false));
vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform } }));

import { AppStoreBanner } from './AppStoreBanner';
import { APP_STORE_URL } from './appStoreBannerState';

afterEach(() => {
  localStorage.clear();
  isNativePlatform.mockReturnValue(false);
});

describe('AppStoreBanner', () => {
  it('shows on a first web visit, linking to the App Store in a new tab', () => {
    render(<AppStoreBanner />);
    expect(screen.getByTestId('app-store-banner')).toHaveTextContent(/App Store/);
    const link = screen.getByTestId('app-store-banner-link');
    expect(link).toHaveAttribute('href', APP_STORE_URL);
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', expect.stringContaining('noopener'));
  });

  it('marks <body> while shown so the shell is pushed beneath it', () => {
    const { unmount } = render(<AppStoreBanner />);
    expect(document.body.classList.contains('app-has-store-banner')).toBe(true);
    unmount();
    expect(document.body.classList.contains('app-has-store-banner')).toBe(false);
  });

  it('renders nothing inside the native shell', () => {
    isNativePlatform.mockReturnValue(true);
    render(<AppStoreBanner />);
    expect(screen.queryByTestId('app-store-banner')).not.toBeInTheDocument();
    expect(document.body.classList.contains('app-has-store-banner')).toBe(false);
  });

  it('renders nothing once dismissed on this device', () => {
    localStorage.setItem('cadence.appStoreBanner.dismissed', 'true');
    render(<AppStoreBanner />);
    expect(screen.queryByTestId('app-store-banner')).not.toBeInTheDocument();
  });

  it('dismissing removes the banner, releases the body mark and persists', () => {
    render(<AppStoreBanner />);
    fireEvent.click(screen.getByTestId('app-store-banner-dismiss'));
    expect(screen.queryByTestId('app-store-banner')).not.toBeInTheDocument();
    expect(document.body.classList.contains('app-has-store-banner')).toBe(false);
    expect(localStorage.getItem('cadence.appStoreBanner.dismissed')).toBe('true');
  });
});
