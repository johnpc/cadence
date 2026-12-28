/**
 * Fetch the offline shell's code-split pieces while the network is still there.
 *
 * The offline shell appears the moment the connection drops (OfflineReason
 * `unreachable`). Its sidebar nav and pages are lazy chunks, and a chunk that
 * has never been loaded cannot be fetched once offline — the swap would then
 * crash the sidebar (no content boundary there) or leave pages on "Try again".
 * Warming them once, shortly after the streaming shell is up, makes the swap
 * instant and independent of the network. Built apps also have the service
 * worker's precache; the dev server and the simulator do not.
 *
 * The full player is warmed the same way: it is its own chunk (entry budget),
 * the mini-player mounts it the moment a track loads, and a downloaded track
 * must play — and open its player — with no network at all.
 */
let warmed = false;

export const OFFLINE_SHELL_WARM_DELAY_MS = 2_000;

type Loader = () => Promise<unknown>;

const defaultLoad: Loader = () =>
  Promise.all([
    import('../offline/OfflineSidebarNav'),
    import('../offline/OfflineHome'),
    import('../offline/OfflineLibraryPage'),
    import('../offline/OfflineBooksPage'),
    import('../player/FullPlayer'),
  ]);

/** Load the offline shell's chunks once; a failure (already offline) lets a
 * later call try again. */
export function warmOfflineShell(load: Loader = defaultLoad): Promise<void> {
  if (warmed) return Promise.resolve();
  warmed = true;
  return load().then(
    () => undefined,
    () => {
      warmed = false;
    },
  );
}

/** Test-only. */
export const __resetOfflineShellWarm = (): void => {
  warmed = false;
};
