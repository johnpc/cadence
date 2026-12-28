import type { PluginListenerHandle } from '@capacitor/core';
import type { PendingPlay } from '../playOutbox';

/** The shapes shared with ios/App/App/NativeAudioPlugin.swift — the plugin's
 * state snapshot, its queue window items, its playback reports, and the plugin
 * surface itself. Kept apart from the mirror so that file stays readable. */
export interface NativeAudioState {
  src: string;
  currentTime: number;
  duration: number;
  paused: boolean;
  ended: boolean;
  readyState: number;
  rate: number;
  volume: number;
  currentId?: string;
  error?: number;
  queueIndex?: number;
  /** The sleep deadline native holds (epoch ms), when one is armed. */
  sleepEndsAt?: number;
  event?: string;
}

/** A playback report the native reporter got accepted by Jellyfin. */
export interface NativeReport {
  id: string;
  kind: 'start' | 'progress' | 'stop';
}

export interface NativeQueueItem {
  id: string;
  src: string;
  title: string;
  artist: string;
  album: string;
  artUrl: string | null;
  duration: number | null;
  audiobook: boolean;
}

export interface NativeAudioPlugin {
  load(o: { src: string; id?: string; autoplay?: boolean }): Promise<NativeAudioState>;
  play(): Promise<NativeAudioState>;
  pause(): Promise<NativeAudioState>;
  seek(o: { seconds: number }): Promise<NativeAudioState>;
  setRate(o: { rate: number }): Promise<NativeAudioState>;
  setVolume(o: { volume: number }): Promise<NativeAudioState>;
  unload(): Promise<NativeAudioState>;
  getState(): Promise<NativeAudioState>;
  /** Hand native the sleep deadline (epoch ms; null clears): it fades its own
   * volume over `fadeSeconds` and pauses at the deadline even while the web is
   * suspended, then emits a `sleeptimer` state event. */
  setSleepTimer(o: { endsAt: number | null; fadeSeconds: number }): Promise<NativeAudioState>;
  setQueue(o: { items: NativeQueueItem[]; index: number }): Promise<void>;
  setReporting(o: {
    apiBase?: string;
    headers?: Record<string, string>;
    userId?: string;
  }): Promise<void>;
  /** Simulator validation support: whether this is the simulator, whether the
   * launch asked for the liked songs to start playing at boot, and (sleep-timer
   * check) a sleep timer to arm, in seconds from now. */
  getEnvironment(): Promise<{
    simulator: boolean;
    autoplay: boolean;
    sleepSeconds?: number;
    sleepChapter?: boolean;
  }>;
  /** Take (and forget) the plays the native reporter could not deliver — a
   * Start the server never took, or an audiobook position — so the web's play
   * outbox records them once the server answers again. */
  drainUnreported(): Promise<{ plays: PendingPlay[] }>;
  addListener(event: 'state', cb: (state: NativeAudioState) => void): Promise<PluginListenerHandle>;
  addListener(event: 'reported', cb: (e: NativeReport) => void): Promise<PluginListenerHandle>;
}
