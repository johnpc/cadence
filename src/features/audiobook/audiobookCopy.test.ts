import { describe, expect, it } from 'vitest';
import { emptyCopy, sectionTitle } from './audiobookCopy';

describe('sectionTitle', () => {
  it('names the section by what narrows it', () => {
    expect(sectionTitle(true, 'all', true)).toBe('Results');
    expect(sectionTitle(false, 'readalong', true)).toBe('Ready to read along');
    expect(sectionTitle(false, 'wanted', true)).toBe('Want to read');
    expect(sectionTitle(false, 'finished', false)).toBe('Finished audiobooks');
    expect(sectionTitle(false, 'all', true)).toBe('Unfinished audiobooks');
    expect(sectionTitle(false, 'all', false)).toBe('All audiobooks');
    expect(sectionTitle(false, 'reading', false)).toBe('Reading now');
  });

  it('names the bookshelf when the list is one', () => {
    expect(sectionTitle(false, 'all', false, true)).toBe('Your bookshelf');
    expect(sectionTitle(false, 'all', true, true)).toBe('Your bookshelf · unfinished');
    expect(sectionTitle(true, 'all', false, true)).toBe('On your bookshelf');
    expect(sectionTitle(false, 'finished', false, true)).toBe('Finished audiobooks');
  });
});

describe('emptyCopy', () => {
  it('explains the filter that emptied the list', () => {
    expect(emptyCopy('readalong', false).title).toBe('No books ready to read along yet');
    expect(emptyCopy('wanted', false).title).toBe('Nothing on your Want to read list');
    expect(emptyCopy('finished', false).title).toBe('No finished books yet');
    expect(emptyCopy('all', true).title).toBe('All finished');
    expect(emptyCopy('all', false).title).toBe('No audiobooks');
    expect(emptyCopy('reading', false).title).toBe('Nothing under way');
  });
});
