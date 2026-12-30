/**
 * Opt-in real-user-monitoring (RUM) counts: WHICH things happened in this
 * client session and how often — never which item, which user or when.
 *
 * `track(name)` bumps an in-memory counter; `flush()` posts every non-zero
 * counter as ONE batch (`{ events: [{ name, count }] }`) and starts over. A
 * started engine flushes on a schedule and whenever the page is hidden. It is
 * entirely inert while `isEnabled()` is false (the server plugin has not turned
 * telemetry on) and swallows every failure: a batch that does not land keeps its
 * counts for the next scheduled flush, nothing is logged, nothing retries early,
 * nothing can block the UI. Framework-free: the platform (the POST, the clock,
 * the hidden signal) is injected, so the whole thing is tested in plain Node.
 *
 * The names are the server's allowlist (jellyfin-plugin-cadence-config
 * `POST /Cadence/Rum`); anything else is dropped here as well as there.
 */
export const RUM_EVENTS = [
  'app_launched',
  'play_started',
  'play_error',
  'search',
  'download_started',
  'download_completed',
  'request_music',
  'request_book',
  'offline_entered',
  'cast_started',
  'read_along_opened',
] as const;

export type RumEvent = (typeof RUM_EVENTS)[number];

/** One counter of a batch, exactly as the server reads it. */
export interface RumBatchEvent {
  name: RumEvent;
  count: number;
}

/** The server accepts at most this many entries per batch (there are fewer
 * names than that, so this only ever matters if the allowlist grows). */
export const MAX_BATCH_EVENTS = 50;

/** How long counts gather before a scheduled flush. */
export const FLUSH_INTERVAL_MS = 60_000;

export interface TelemetryDeps {
  /** Send one batch. Rejects (or throws) when it did not land. */
  post(events: RumBatchEvent[]): Promise<unknown>;
  /** Whether the server wants client events right now. Read on every call, so
   * a config that arrives after boot takes effect without a restart. */
  isEnabled(): boolean;
  /** Run `fn` once after `ms`; returns a cancel. */
  schedule(fn: () => void, ms: number): () => void;
  /** Call `fn` each time the page goes away (hidden, unloading); returns an
   * unsubscribe. */
  whenHidden(fn: () => void): () => void;
}

export interface Telemetry {
  /** Count one occurrence. A no-op while disabled or for an unknown name. */
  track(name: RumEvent): void;
  /** Post everything counted so far as one batch. Never rejects. */
  flush(): Promise<void>;
  /** Arm the scheduled flush and the flush-on-hidden. Returns a stop. A no-op
   * (returning a no-op) while disabled. */
  start(): () => void;
  /** The counts gathered and not yet sent (for tests and diagnostics). */
  pending(): RumBatchEvent[];
}

const isRumEvent = (name: string): name is RumEvent =>
  (RUM_EVENTS as readonly string[]).includes(name);

export function createTelemetry(deps: TelemetryDeps): Telemetry {
  const counts = new Map<RumEvent, number>();

  const add = (name: RumEvent, by: number) => counts.set(name, (counts.get(name) ?? 0) + by);

  const pending = (): RumBatchEvent[] =>
    [...counts.entries()].map(([name, count]) => ({ name, count }));

  const track = (name: RumEvent): void => {
    if (!deps.isEnabled() || !isRumEvent(name)) return;
    add(name, 1);
  };

  const flush = async (): Promise<void> => {
    if (!deps.isEnabled()) {
      counts.clear();
      return;
    }
    const events = pending().slice(0, MAX_BATCH_EVENTS);
    if (events.length === 0) return;
    counts.clear();
    try {
      await deps.post(events);
    } catch {
      // Not delivered: keep the counts (bounded — one entry per name) for the
      // next scheduled flush. No early retry, no log.
      for (const e of events) add(e.name, e.count);
    }
  };

  const start = (): (() => void) => {
    if (!deps.isEnabled()) return () => undefined;
    let cancel: () => void = () => undefined;
    let stopped = false;
    const arm = () => {
      cancel = deps.schedule(() => {
        void flush().then(() => {
          if (!stopped) arm();
        });
      }, FLUSH_INTERVAL_MS);
    };
    arm();
    const offHidden = deps.whenHidden(() => void flush());
    return () => {
      stopped = true;
      cancel();
      offHidden();
    };
  };

  return { track, flush, start, pending };
}
