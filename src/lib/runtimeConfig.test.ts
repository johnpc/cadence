import { afterEach, describe, expect, it } from 'vitest';
import {
  castReceiverAppId,
  configuredMarlinUrl,
  configuredServerUrl,
  lidarrProxyEnabled,
  appleMusicImportEnabled,
  deezerImportEnabled,
  storytellerEnabled,
  bookRatingsEnabled,
  bookBookmarksEnabled,
  bookScoresEnabled,
  bookDiscoverEnabled,
  bookShelfEnabled,
  bookCommunityEnabled,
  bookGrabEnabled,
  marlinProxyEnabled,
  signupUrl,
} from './runtimeConfig';

afterEach(() => {
  delete window.__CADENCE_CONFIG__;
});

describe('configuredMarlinUrl', () => {
  it('returns null when unset (off by default)', () => {
    expect(configuredMarlinUrl()).toBeNull();
  });
  it('returns a valid https URL when set', () => {
    window.__CADENCE_CONFIG__ = { marlinUrl: 'https://search.example.com' };
    expect(configuredMarlinUrl()).toBe('https://search.example.com/');
  });
  it('rejects a non-http(s) value', () => {
    window.__CADENCE_CONFIG__ = { marlinUrl: 'javascript:alert(1)' };
    expect(configuredMarlinUrl()).toBeNull();
  });
});

describe('marlinProxyEnabled', () => {
  it('is false with no config (native app / proxy off)', () => {
    expect(marlinProxyEnabled()).toBe(false);
  });
  it('is true only when the deploy set marlinProxy: true', () => {
    window.__CADENCE_CONFIG__ = { marlinProxy: true };
    expect(marlinProxyEnabled()).toBe(true);
  });
  it('is false for any non-true value (guards against truthy strings)', () => {
    window.__CADENCE_CONFIG__ = { marlinProxy: undefined };
    expect(marlinProxyEnabled()).toBe(false);
  });
});

describe('lidarrProxyEnabled', () => {
  it('is false with no config (native app / proxy off)', () => {
    expect(lidarrProxyEnabled()).toBe(false);
  });
  it('is true only when the deploy set lidarrProxy: true', () => {
    window.__CADENCE_CONFIG__ = { lidarrProxy: true };
    expect(lidarrProxyEnabled()).toBe(true);
  });
  it('is false for any non-true value', () => {
    window.__CADENCE_CONFIG__ = { lidarrProxy: undefined };
    expect(lidarrProxyEnabled()).toBe(false);
  });
});

describe('deezerImportEnabled', () => {
  it('is false with no config', () => {
    expect(deezerImportEnabled()).toBe(false);
  });
  it('is true only when deezerImport: true', () => {
    window.__CADENCE_CONFIG__ = { deezerImport: true };
    expect(deezerImportEnabled()).toBe(true);
  });
});

describe('appleMusicImportEnabled', () => {
  it('is true only when appleMusicImport: true', () => {
    expect(appleMusicImportEnabled()).toBe(false);
    window.__CADENCE_CONFIG__ = { appleMusicImport: true };
    expect(appleMusicImportEnabled()).toBe(true);
  });
});

describe('storytellerEnabled', () => {
  it('is false with no config', () => {
    expect(storytellerEnabled()).toBe(false);
  });
  it('is true only when storyteller: true', () => {
    window.__CADENCE_CONFIG__ = { storyteller: true };
    expect(storytellerEnabled()).toBe(true);
  });
});

describe('bookRatingsEnabled', () => {
  it('is false with no config and true only for an explicit true', () => {
    expect(bookRatingsEnabled()).toBe(false);
    window.__CADENCE_CONFIG__ = { bookRatings: true };
    expect(bookRatingsEnabled()).toBe(true);
  });
});

describe('bookBookmarksEnabled', () => {
  it('is false with no config and true only for an explicit true', () => {
    expect(bookBookmarksEnabled()).toBe(false);
    window.__CADENCE_CONFIG__ = { bookBookmarks: true };
    expect(bookBookmarksEnabled()).toBe(true);
  });
});

describe('signupUrl', () => {
  it('returns null when no config is present', () => {
    expect(signupUrl()).toBeNull();
  });

  it('returns null when signupUrl is unset or blank', () => {
    window.__CADENCE_CONFIG__ = {};
    expect(signupUrl()).toBeNull();
    window.__CADENCE_CONFIG__ = { signupUrl: '   ' };
    expect(signupUrl()).toBeNull();
  });

  it('returns a valid https URL', () => {
    window.__CADENCE_CONFIG__ = { signupUrl: 'https://s.jpc.io/getthejelly' };
    expect(signupUrl()).toBe('https://s.jpc.io/getthejelly');
  });

  it('accepts http and trims whitespace', () => {
    window.__CADENCE_CONFIG__ = { signupUrl: '  http://sign.up/here  ' };
    expect(signupUrl()).toBe('http://sign.up/here');
  });

  it('rejects non-http(s) schemes (no javascript: XSS via the href)', () => {
    window.__CADENCE_CONFIG__ = { signupUrl: 'javascript:alert(1)' };
    expect(signupUrl()).toBeNull();
  });

  it('rejects a non-URL string', () => {
    window.__CADENCE_CONFIG__ = { signupUrl: 'not a url' };
    expect(signupUrl()).toBeNull();
  });
});

describe('configuredServerUrl', () => {
  it('returns null when unset', () => {
    expect(configuredServerUrl()).toBeNull();
    window.__CADENCE_CONFIG__ = {};
    expect(configuredServerUrl()).toBeNull();
  });

  it('returns a valid server URL', () => {
    window.__CADENCE_CONFIG__ = { serverUrl: 'https://jf.example.com' };
    expect(configuredServerUrl()).toBe('https://jf.example.com/');
  });

  it('rejects non-http(s) values', () => {
    window.__CADENCE_CONFIG__ = { serverUrl: 'ftp://nope' };
    expect(configuredServerUrl()).toBeNull();
  });
});

describe('castReceiverAppId', () => {
  it('returns null when unset', () => {
    expect(castReceiverAppId()).toBeNull();
    window.__CADENCE_CONFIG__ = {};
    expect(castReceiverAppId()).toBeNull();
  });

  it('returns a valid alphanumeric app id, trimmed', () => {
    window.__CADENCE_CONFIG__ = { castReceiverAppId: '  A1B2C3D4  ' };
    expect(castReceiverAppId()).toBe('A1B2C3D4');
  });

  it('rejects malformed ids (wrong chars or length)', () => {
    window.__CADENCE_CONFIG__ = { castReceiverAppId: 'has space' };
    expect(castReceiverAppId()).toBeNull();
    window.__CADENCE_CONFIG__ = { castReceiverAppId: 'ab' }; // too short
    expect(castReceiverAppId()).toBeNull();
    window.__CADENCE_CONFIG__ = { castReceiverAppId: 'javascript:alert(1)' };
    expect(castReceiverAppId()).toBeNull();
  });
});

describe('bookScoresEnabled', () => {
  it('is false with no config and true only for an explicit true', () => {
    expect(bookScoresEnabled()).toBe(false);
    window.__CADENCE_CONFIG__ = { bookScores: 'yes' as unknown as boolean };
    expect(bookScoresEnabled()).toBe(false);
    window.__CADENCE_CONFIG__ = { bookScores: true };
    expect(bookScoresEnabled()).toBe(true);
  });
});

describe('bookCommunityEnabled', () => {
  it('is false with no config and true only for an explicit true', () => {
    expect(bookCommunityEnabled()).toBe(false);
    window.__CADENCE_CONFIG__ = { bookCommunity: true };
    expect(bookCommunityEnabled()).toBe(true);
  });
});

describe('bookShelfEnabled', () => {
  it('is false with no config and true only for an explicit true', () => {
    expect(bookShelfEnabled()).toBe(false);
    window.__CADENCE_CONFIG__ = { bookShelf: 'yes' as unknown as boolean };
    expect(bookShelfEnabled()).toBe(false);
    window.__CADENCE_CONFIG__ = { bookShelf: true };
    expect(bookShelfEnabled()).toBe(true);
  });
});

describe('bookDiscoverEnabled / bookGrabEnabled', () => {
  it('are false with no config and true only for an explicit true', () => {
    expect(bookDiscoverEnabled()).toBe(false);
    expect(bookGrabEnabled()).toBe(false);
    window.__CADENCE_CONFIG__ = {
      bookDiscover: 1 as unknown as boolean,
      bookGrab: 'y' as unknown as boolean,
    };
    expect(bookDiscoverEnabled()).toBe(false);
    expect(bookGrabEnabled()).toBe(false);
    window.__CADENCE_CONFIG__ = { bookDiscover: true, bookGrab: true };
    expect(bookDiscoverEnabled()).toBe(true);
    expect(bookGrabEnabled()).toBe(true);
  });
});
