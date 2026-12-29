import { watch } from '../../../lib/store';
import { telemetry } from '../../../lib/rum';
import { currentTrack } from '../queue';
import type { PlayerEngine, PlayerState } from '../engine/types';

/** Sound is really coming out — locally or on a cast receiver. */
const audible = (s: PlayerState): boolean => s.status === 'playing' || s.status === 'casting';

/**
 * Count playback for the opt-in usage telemetry (lib/telemetry.ts): one
 * `play_started` the first time each loaded track produces sound (a pause and
 * resume of the same track is not another start; the same song queued again
 * later is), and one `play_error` each time the player gives up on a track
 * (`health` → `failed`: the stream or the element died and the listener saw
 * "Couldn't play that track"). Names and counts only — never which track.
 * Inert while the server has not turned telemetry on (track() is a no-op).
 */
export function attachTelemetry(engine: Pick<PlayerEngine, 'state'>): () => void {
  let startedFor: string | null = null;
  const offPlay = watch(
    engine.state,
    (s) => ({ id: currentTrack(s.queue)?.Id ?? null, audible: audible(s) }),
    ({ id, audible }) => {
      if (id !== startedFor && !audible) startedFor = null;
      if (id && audible && id !== startedFor) {
        startedFor = id;
        telemetry.track('play_started');
      }
    },
    { equals: (a, b) => a.id === b.id && a.audible === b.audible },
  );
  const offHealth = watch(
    engine.state,
    (s) => s.health,
    (health) => {
      if (health === 'failed') telemetry.track('play_error');
    },
  );
  return () => {
    offPlay();
    offHealth();
  };
}
