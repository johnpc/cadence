import { attachPlaybackReporting } from './playbackReporting';
import { attachDocumentTitle } from './documentTitle';
import { attachInterruptionResume } from './interruptionResume';
import { attachAudioRouteLost } from './audioRouteLost';
import { attachMediaSession } from './mediaSessionSync';
import { attachTelemetry } from './telemetry';
import { Capacitor } from '@capacitor/core';
import { hasNowPlayingBridge } from '../../nowplaying/nowPlayingBridge';
import { hasWatchBridge } from '../../watch/watchBridge';
import type { NativeAudioElement } from '../engine/nativeAudio';
import type { EngineDeps, PlayerEngine } from '../engine/types';

/**
 * Every subscriber of the player, in one list. Each one only reads the engine's
 * state and calls its commands — adding a surface (a widget, a new remote) is
 * one more line here, not another hook threaded through PlayerProvider.
 */
export function attachIntegrations(
  engine: PlayerEngine,
  opts: { onReported: () => void; audio?: EngineDeps['audio'] },
): () => void {
  // On iOS the native engine reports to Jellyfin itself (JellyfinReporter.swift)
  // — it keeps reporting while the web is suspended — so the web reporter
  // stands down there, and native drives the queue window instead.
  const native = !!opts.audio && 'resync' in opts.audio;
  const detach = [
    native ? () => undefined : attachPlaybackReporting(engine, opts.onReported),
    // Not needed in the first second of a session: their own chunks keep the
    // entry inside its size budget.
    attachLazily(
      () => import('./endlessPlay'),
      (m) => m.attachEndlessPlay(engine),
    ),
    attachLazily(
      () => import('./nextTrackPrefetch'),
      (m) => m.attachNextTrackPrefetch(engine),
    ),
    // An end-of-chapter sleep timer follows seeks, speed changes and part changes.
    attachLazily(
      () => import('./sleepChapterSync'),
      (m) => m.attachSleepChapterSync(engine),
    ),
    attachDocumentTitle(engine),
    attachInterruptionResume(engine),
    attachAudioRouteLost(engine),
    attachMediaSession(engine),
    attachTelemetry(engine),
    // Desktop-only; its own chunk keeps the entry inside its size budget.
    attachLazily(
      () => import('./keyboardShortcuts'),
      (m) => m.attachKeyboardShortcuts(engine),
    ),
  ];
  if (Capacitor.isNativePlatform() || hasNowPlayingBridge() || hasWatchBridge()) {
    const nativeAudio = native ? (opts.audio as NativeAudioElement) : null;
    detach.push(
      attachLazily(
        () => import('./nativeIntegrations'),
        (m) => m.attachNativeIntegrations(engine, nativeAudio, opts.onReported),
      ),
    );
  }
  return () => detach.forEach((off) => off());
}

/** Attach a subscriber from a lazily imported chunk; a detach before the import
 * lands cancels the attach. */
function attachLazily<M>(load: () => Promise<M>, attach: (m: M) => () => void): () => void {
  let detach: (() => void) | null = null;
  let cancelled = false;
  void load().then((m) => {
    if (cancelled) return;
    detach = attach(m);
  });
  return () => {
    cancelled = true;
    detach?.();
  };
}
