import { createStore } from '../../lib/store';

/** The book the user just marked finished (its id), so its page can invite a
 * rating once — cleared when they rate, or when the page goes away. Not
 * persisted: it is a moment, not a setting. */
export const ratePromptStore = createStore<string | null>(null);
