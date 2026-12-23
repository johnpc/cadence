/**
 * Which of native's `state` reports the web mirror may believe while a track
 * change is in flight.
 *
 * The mirror asks native to load a new src and, until native answers, keeps
 * hearing about the track it is leaving (AVPlayer's periodic time observer runs
 * every 250 ms, and the first state of the new item can still carry the old
 * playhead). Merging those made `currentTime` jump back to the old track's
 * position for a moment — long enough for a Previous tapped right after Next
 * to read as "15 s in → restart this track" instead of going back (seen as a
 * one-in-seven failure of the iOS player-controls smoke, Dec-23 2026).
 */
export interface Handoff {
  /** The src the web most recently asked native for ('' = nothing). */
  pendingSrc: string;
  /** The src native last confirmed it holds. */
  knownSrc: string;
  /** Srcs the web asked for and then abandoned before native answered. */
  superseded: ReadonlySet<string>;
}

export type ReportVerdict = 'current' | 'stale' | 'advanced';

/** `current`: about the track we want — merge it. `stale`: about a track we are
 * leaving (or never got to) — drop it. `advanced`: native moved to a track we
 * did not ask for (auto-advance, lock-screen skip) — the queue must follow. */
export function classifyReport(reportSrc: string | undefined, h: Handoff): ReportVerdict {
  if (!reportSrc || reportSrc === h.pendingSrc) return 'current';
  if (h.superseded.has(reportSrc)) return 'stale';
  if (reportSrc === h.knownSrc) return h.pendingSrc ? 'stale' : 'current';
  return 'advanced';
}
