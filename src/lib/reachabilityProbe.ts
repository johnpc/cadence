import { request } from './jellyfinFetch';

/**
 * Ask the server whether it is back. `request` itself flips the reachability
 * store (`online` on a reply, `offline` on a network failure), so the caller
 * needs nothing but the boolean. Public endpoint: works signed in or not, and
 * never counts as the user doing anything.
 */
export async function probeServer(): Promise<boolean> {
  try {
    await request('/System/Info/Public');
    return true;
  } catch {
    return false;
  }
}
