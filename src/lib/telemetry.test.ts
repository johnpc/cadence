// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import {
  createTelemetry,
  FLUSH_INTERVAL_MS,
  RUM_EVENTS,
  type RumBatchEvent,
  type RumEvent,
  type TelemetryDeps,
} from './telemetry';

/** A fake platform: a recorded POST, a manual clock and a manual hidden signal. */
function platform(options: { enabled?: boolean; post?: TelemetryDeps['post'] } = {}) {
  let enabled = options.enabled ?? true;
  const posted: RumBatchEvent[][] = [];
  const scheduled: { fn: () => void; ms: number; cancelled: boolean }[] = [];
  const hidden: (() => void)[] = [];
  const deps: TelemetryDeps = {
    post:
      options.post ??
      vi.fn((events: RumBatchEvent[]) => {
        posted.push(events);
        return Promise.resolve();
      }),
    isEnabled: () => enabled,
    schedule: (fn, ms) => {
      const entry = { fn, ms, cancelled: false };
      scheduled.push(entry);
      return () => {
        entry.cancelled = true;
      };
    },
    whenHidden: (fn) => {
      hidden.push(fn);
      return () => hidden.splice(hidden.indexOf(fn), 1);
    },
  };
  /** Fire the newest live timer. */
  const tick = async () => {
    const live = scheduled.filter((s) => !s.cancelled);
    live[live.length - 1]?.fn();
    await Promise.resolve();
    await Promise.resolve();
  };
  const hide = async () => {
    hidden.forEach((fn) => fn());
    await Promise.resolve();
  };
  return {
    deps,
    posted,
    scheduled,
    hidden,
    tick,
    hide,
    setEnabled: (on: boolean) => {
      enabled = on;
    },
  };
}

describe('createTelemetry', () => {
  it('batches counts by name and posts them once, then starts over', async () => {
    const p = platform();
    const t = createTelemetry(p.deps);
    t.track('search');
    t.track('search');
    t.track('play_started');
    expect(t.pending()).toEqual([
      { name: 'search', count: 2 },
      { name: 'play_started', count: 1 },
    ]);
    await t.flush();
    expect(p.posted).toEqual([
      [
        { name: 'search', count: 2 },
        { name: 'play_started', count: 1 },
      ],
    ]);
    expect(t.pending()).toEqual([]);
    // Nothing new → nothing sent.
    await t.flush();
    expect(p.posted).toHaveLength(1);
  });

  it('only counts allowlisted names (the server drops anything else, so do we)', () => {
    const p = platform();
    const t = createTelemetry(p.deps);
    t.track('nope' as RumEvent);
    t.track('Search' as RumEvent);
    for (const name of RUM_EVENTS) t.track(name);
    expect(t.pending().map((e) => e.name)).toEqual([...RUM_EVENTS]);
    expect(t.pending().every((e) => e.count === 1)).toBe(true);
  });

  it('is inert while disabled: nothing counted, nothing posted, nothing scheduled', async () => {
    const p = platform({ enabled: false });
    const t = createTelemetry(p.deps);
    t.track('app_launched');
    expect(t.pending()).toEqual([]);
    const stop = t.start();
    expect(p.scheduled).toHaveLength(0);
    expect(p.hidden).toHaveLength(0);
    await t.flush();
    expect(p.posted).toHaveLength(0);
    stop();
  });

  it('drops what was counted if the server turns telemetry off before a flush', async () => {
    const p = platform();
    const t = createTelemetry(p.deps);
    t.track('search');
    p.setEnabled(false);
    await t.flush();
    expect(p.posted).toHaveLength(0);
    expect(t.pending()).toEqual([]);
  });

  it('flushes when the page is hidden and on the 60 s schedule, re-arming each time', async () => {
    const p = platform();
    const t = createTelemetry(p.deps);
    const stop = t.start();
    expect(p.scheduled[0]?.ms).toBe(FLUSH_INTERVAL_MS);

    t.track('download_started');
    await p.hide();
    expect(p.posted).toEqual([[{ name: 'download_started', count: 1 }]]);

    t.track('download_completed');
    await p.tick();
    expect(p.posted[1]).toEqual([{ name: 'download_completed', count: 1 }]);
    // The next interval is armed after the flush settles.
    expect(p.scheduled.filter((s) => !s.cancelled)).toHaveLength(1);

    stop();
    expect(p.scheduled.every((s) => s.cancelled)).toBe(true);
    expect(p.hidden).toHaveLength(0);
    // A timer that fires after stop does not arm another.
    const armed = p.scheduled.length;
    p.scheduled[p.scheduled.length - 1].fn();
    await Promise.resolve();
    await Promise.resolve();
    expect(p.scheduled.length).toBe(armed);
  });

  it('swallows a failed post and keeps those counts for the next flush (no early retry)', async () => {
    let fail = true;
    const posted: RumBatchEvent[][] = [];
    const post = vi.fn((events: RumBatchEvent[]) => {
      if (fail) return Promise.reject(new Error('503'));
      posted.push(events);
      return Promise.resolve();
    });
    const p = platform({ post });
    const t = createTelemetry(p.deps);
    t.track('request_music');
    await expect(t.flush()).resolves.toBeUndefined();
    expect(post).toHaveBeenCalledTimes(1);
    expect(t.pending()).toEqual([{ name: 'request_music', count: 1 }]);
    // Counted again meanwhile: the retained and the new counts merge.
    t.track('request_music');
    fail = false;
    await t.flush();
    expect(posted).toEqual([[{ name: 'request_music', count: 2 }]]);
  });

  it('swallows a post that throws synchronously too', async () => {
    const p = platform({
      post: () => {
        throw new TypeError('no fetch');
      },
    });
    const t = createTelemetry(p.deps);
    t.track('cast_started');
    await expect(t.flush()).resolves.toBeUndefined();
    expect(t.pending()).toEqual([{ name: 'cast_started', count: 1 }]);
  });
});
