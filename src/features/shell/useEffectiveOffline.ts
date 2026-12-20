import { useOfflineReason } from './useOfflineShell';

/** Whether the app is offline right now, for either reason — the single boolean
 * the data layer (search source, load states) reads. Same signal as the shell. */
export function useEffectiveOffline(): boolean {
  return useOfflineReason() !== null;
}
