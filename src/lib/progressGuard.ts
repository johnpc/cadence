/**
 * Books whose progress was cleared while the player still held them.
 *
 * Ending a playback session writes the item's position one last time (the
 * Stopped report, then an audiobook's own save), and that write can land after
 * the clear — putting the book straight back into Continue listening. So a clear
 * of a loaded book leaves a note here: the reporter skips position saves for it,
 * and once the session's last write has landed the clear runs again and the note
 * is dropped. Same idea as favoriteGuard.
 */
const cleared = new Map<string, () => Promise<void>>();

/** Progress on `id` is being cleared; `clearAgain` runs after its session ends. */
export const noteProgressCleared = (id: string, clearAgain: () => Promise<void>): void => {
  cleared.set(id, clearAgain);
};

/** Whether a position save for `id` would undo a clear. */
export const isProgressCleared = (id: string): boolean => cleared.has(id);

/** Drop the note (the item is being played again, or the clear failed). */
export const forgetProgressCleared = (id: string): void => {
  cleared.delete(id);
};

/** The session for `id` has written its last: repeat the clear, if one is noted. */
export async function settleProgressCleared(id: string): Promise<void> {
  const clearAgain = cleared.get(id);
  cleared.delete(id);
  await clearAgain?.().catch(() => undefined);
}
