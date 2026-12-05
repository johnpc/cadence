import { createStoredValue } from '../../lib/store';

/** Whether the Books tab hides finished books (every part played). Per-device
 * (localStorage, 'on'/'off'); anything else reads as off. */
export const hideFinishedStore = createStoredValue<boolean>({
  key: 'cadence.books.hideFinished',
  parse: (raw) => raw === 'on',
  serialize: (on) => (on ? 'on' : 'off'),
});
