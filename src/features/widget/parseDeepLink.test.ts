import { describe, expect, it } from 'vitest';
import {
  downloadLinkItem,
  isPlayLink,
  offlineLinkState,
  parseOpenPath,
  playLinkBook,
} from './parseDeepLink';

describe('parseOpenPath', () => {
  it('extracts the decoded path from a cadence open link', () => {
    expect(parseOpenPath('cadence://open?path=%2Faudiobooks')).toBe('/audiobooks');
    expect(parseOpenPath('cadence://open?path=%2Falbum%2Fa1')).toBe('/album/a1');
  });

  it('recognises the diagnostics play link and nothing else as it', () => {
    expect(isPlayLink('cadence://play')).toBe(true);
    expect(isPlayLink('cadence://play?x=1')).toBe(true);
    expect(isPlayLink('cadence://open?path=/play')).toBe(false);
    expect(playLinkBook('cadence://play')).toBeNull();
    expect(playLinkBook('cadence://play?book=49614fe6d469235cfd595b6e31bd34da')).toBe(
      '49614fe6d469235cfd595b6e31bd34da',
    );
    expect(playLinkBook('cadence://play?book=../x')).toBeNull();
    expect(playLinkBook('cadence://open?book=49614fe6d469235cfd595b6e31bd34da')).toBeNull();
    expect(downloadLinkItem('cadence://download?book=49614fe6d469235cfd595b6e31bd34da')).toBe(
      '49614fe6d469235cfd595b6e31bd34da',
    );
    expect(downloadLinkItem('cadence://play?book=49614fe6d469235cfd595b6e31bd34da')).toBeNull();
    expect(downloadLinkItem('not a url')).toBeNull();
    expect(offlineLinkState('cadence://offline?on=1')).toBe(true);
    expect(offlineLinkState('cadence://offline?on=0')).toBe(false);
    expect(offlineLinkState('cadence://offline?on=maybe')).toBeNull();
    expect(offlineLinkState('cadence://play?on=1')).toBeNull();
    expect(offlineLinkState('nope')).toBeNull();
    expect(isPlayLink('https://cadence.jpc.io/play')).toBe(false);
    expect(isPlayLink('not a url')).toBe(false);
  });

  it('rejects a non-cadence scheme', () => {
    expect(parseOpenPath('https://open?path=%2Fhome')).toBeNull();
    expect(parseOpenPath('http://cadence.jpc.io/audiobook/x')).toBeNull();
    expect(parseOpenPath('ftp://cadence.jpc.io/audiobook/x')).toBeNull();
  });

  it('maps a universal link on the claimed host to its in-app path', () => {
    expect(
      parseOpenPath('https://cadence.jpc.io/audiobook/hogfather-discworld-book-20-49614fe6'),
    ).toBe('/audiobook/hogfather-discworld-book-20-49614fe6');
    expect(parseOpenPath('https://CADENCE.jpc.io/album/a1?x=1')).toBe('/album/a1?x=1');
    expect(parseOpenPath('https://cadence.jpc.io')).toBe('/');
  });

  it('ignores https links on any other host', () => {
    expect(parseOpenPath('https://evil.com/audiobook/x')).toBeNull();
    expect(parseOpenPath('https://cadence.jpc.io.evil.com/audiobook/x')).toBeNull();
  });

  it('rejects the wrong host', () => {
    expect(parseOpenPath('cadence://play?path=%2Fhome')).toBeNull();
  });

  it('rejects a missing or off-app path', () => {
    expect(parseOpenPath('cadence://open')).toBeNull();
    expect(parseOpenPath('cadence://open?path=https://evil.com')).toBeNull();
    expect(parseOpenPath('cadence://open?path=%2F%2Fevil.com')).toBeNull();
  });

  it('rejects garbage', () => {
    expect(parseOpenPath('not a url')).toBeNull();
  });
});
