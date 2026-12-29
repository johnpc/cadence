import { describe, expect, it } from 'vitest';
import { chapterEndSeconds } from './sleepChapterEnd';

const chapters = [
  { name: 'One', start: 0 },
  { name: 'Two', start: 100 },
  { name: 'Three', start: 250 },
];

describe('chapterEndSeconds', () => {
  it('is the next marker, the file end in the last chapter, or the file end without markers', () => {
    expect(chapterEndSeconds(chapters, 10, 400)).toBe(100);
    expect(chapterEndSeconds(chapters, 100, 400)).toBe(250);
    expect(chapterEndSeconds(chapters, 300, 400)).toBe(400);
    expect(chapterEndSeconds([], 30, 150)).toBe(150);
  });

  it('never points past the file; without a duration only a marker can answer', () => {
    expect(chapterEndSeconds(chapters, 10, 50)).toBe(50);
    expect(chapterEndSeconds(chapters, 10, 0)).toBe(100);
    expect(chapterEndSeconds(chapters, 300, 0)).toBeNaN();
    expect(chapterEndSeconds([], 30, Number.NaN)).toBeNaN();
  });
});
