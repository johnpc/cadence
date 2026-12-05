import { describe, expect, it } from 'vitest';
import { applyFinishedFilter } from './finishedFilter';
import type { Book } from './groupBooks';
import type { JellyfinItem } from '../../lib/jellyfinTypes';

const part = (id: string, played?: boolean): JellyfinItem =>
  ({ Id: id, Name: id, Type: 'AudioBook', UserData: { Played: played } }) as JellyfinItem;
const book = (title: string, parts: JellyfinItem[]): Book => ({
  id: title,
  title,
  book: parts[0],
  parts,
});

const finished = book('Done', [part('d1', true), part('d2', true)]);
const halfway = book('Half', [part('h1', true), part('h2')]);
const fresh = book('Fresh', [part('f1')]);

describe('applyFinishedFilter', () => {
  it('leaves the list alone when off', () => {
    expect(applyFinishedFilter([finished, halfway, fresh], false)).toEqual([
      finished,
      halfway,
      fresh,
    ]);
  });

  it('hides only books whose every part is played', () => {
    expect(applyFinishedFilter([finished, halfway, fresh], true)).toEqual([halfway, fresh]);
  });
});
