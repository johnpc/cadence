import { describe, expect, it, vi } from 'vitest';
import { sleepSheetButtons, type SleepSheetActions } from './sleepSheetButtons';

const actions = (): SleepSheetActions => ({
  pickMinutes: vi.fn(),
  pickChapter: vi.fn(),
  extend: vi.fn(),
  off: vi.fn(),
});

describe('sleepSheetButtons', () => {
  it('off: the presets, End of chapter for a book, Cancel', () => {
    const a = actions();
    const rows = sleepSheetButtons({ kind: 'off' }, { audiobook: true, chapterKnown: true }, a);
    expect(rows.map((r) => r.text)).toEqual([
      '5 min',
      '15 min',
      '30 min',
      '45 min',
      '1 hour',
      'End of chapter',
      'Cancel',
    ]);
    rows[1].handler?.();
    expect(a.pickMinutes).toHaveBeenCalledWith(15);
    rows[5].handler?.();
    expect(a.pickChapter).toHaveBeenCalled();
    expect(rows.at(-1)?.role).toBe('cancel');
  });

  it('a song says End of track; an unknown end hides the row', () => {
    const rows = sleepSheetButtons(
      { kind: 'off' },
      { audiobook: false, chapterKnown: true },
      actions(),
    );
    expect(rows.find((r) => r.id === 'chapter')?.text).toBe('End of track');
    const none = sleepSheetButtons(
      { kind: 'off' },
      { audiobook: false, chapterKnown: false },
      actions(),
    );
    expect(none.find((r) => r.id === 'chapter')).toBeUndefined();
  });

  it('running: +15 min and Turn off lead', () => {
    const a = actions();
    const rows = sleepSheetButtons(
      { kind: 'minutes', endsAt: 1 },
      { audiobook: false, chapterKnown: true },
      a,
    );
    expect(rows.slice(0, 2).map((r) => r.text)).toEqual(['+15 min', 'Turn off']);
    rows[0].handler?.();
    rows[1].handler?.();
    expect(a.extend).toHaveBeenCalled();
    expect(a.off).toHaveBeenCalled();
    expect(rows[1].role).toBe('destructive');
  });
});
