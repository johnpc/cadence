// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { bookMenuButtons, type BookMenuActions } from './bookMenuButtons';

const actions = (over: Partial<BookMenuActions> = {}): BookMenuActions => ({
  play: vi.fn(),
  started: false,
  toggleWanted: vi.fn(),
  wanted: false,
  toggleFinished: vi.fn(),
  finished: false,
  clearProgress: null,
  toggleDownload: vi.fn(),
  downloadState: 'none',
  share: vi.fn(),
  ...over,
});

const labels = (a: BookMenuActions) => bookMenuButtons(a).map((b) => b.text);

describe('bookMenuButtons', () => {
  it('lists play, shortlist, finished, download, share and cancel', () => {
    expect(labels(actions())).toEqual([
      'Play',
      'Add to Want to read',
      'Mark as finished',
      'Download',
      'Share',
      'Cancel',
    ]);
  });

  it('labels follow the state', () => {
    expect(
      labels(actions({ started: true, wanted: true, finished: true, downloadState: 'downloaded' })),
    ).toEqual([
      'Resume',
      'Remove from Want to read',
      'Mark as unfinished',
      'Remove download',
      'Share',
      'Cancel',
    ]);
    expect(labels(actions({ downloadState: 'downloading' }))[3]).toBe('Downloading…');
  });

  it('offers Clear progress only when there is progress to clear', () => {
    const clearProgress = vi.fn();
    const button = bookMenuButtons(actions({ clearProgress })).find(
      (b) => b.text === 'Clear progress',
    );
    button?.handler?.();
    expect(clearProgress).toHaveBeenCalledOnce();
    expect(labels(actions())).not.toContain('Clear progress');
  });

  it('wires each button to its action and marks cancel', () => {
    const a = actions();
    const buttons = bookMenuButtons(a);
    buttons[1].handler?.();
    buttons[2].handler?.();
    expect(a.toggleWanted).toHaveBeenCalled();
    expect(a.toggleFinished).toHaveBeenCalled();
    expect(buttons[buttons.length - 1].role).toBe('cancel');
  });
});
