import { log } from '../../../lib/diagnostics/diagnosticsStore';
import { adoptPlaybackAudioSession } from '../../../lib/webAudioSession';
import { notifyNativePlaybackStarted } from '../../../lib/nativeAudioSession';
import { getSession, onSessionChange } from '../../../lib/sessionStore';
import { random } from '../../../lib/random';
import { tap } from '../../../lib/haptics';
import { isCastConnected, isCastPlaying, onCastStateChange } from '../../cast/castStore';
import { castSeek, castToggle, castTrack, stopCast } from '../../cast/castActions';
import { storytellerResumeSeconds } from '../../readalong/storytellerResume';
import { loadQueue, saveQueue } from '../queuePersistence';
import { loadModes, saveModes } from '../playerModes';
import { loadRates, loadVolume, saveRates, saveVolume } from '../playbackPrefs';
import { loadSleepTimer, saveSleepTimer } from '../sleepPersistence';
import { resolveTrackSrc, resolveTranscodeSrc } from '../startPlayback';
import { getReachability } from '../../../lib/reachabilityStore';
import { readForceOffline } from '../../settings/forceOfflineStore';
import { isDownloaded } from '../../downloads/downloadStore';
import { probeServer } from '../../../lib/serverProbe';
import { nativeAudioImpl } from './nativeAudioRegistry';
import type { EngineDeps } from './types';

/** How long a buffering stall may last before recovery. 45 s is the measured
 * worst case for a cold remote transcode — a shorter budget (20 s) "recovered"
 * streams that were about to succeed, restarting or skipping a good track. */
export const STALL_TIMEOUT_MS = 45_000;

/**
 * The real platform for the engine: an HTMLAudioElement attached (hidden) to the
 * DOM so OS media controls and e2e can see it, the iOS playback audio session,
 * localStorage preferences, the session store, the Cast plugin, and toasts.
 */
export function browserEngineDeps(notify: (message: string) => void): EngineDeps {
  // On the iOS app the sound comes from the native AVPlayer (see nativeAudio.ts);
  // everywhere else from a hidden <audio>.
  const nativeImpl = nativeAudioImpl();
  const native = nativeImpl !== null;
  const audio = nativeImpl ? nativeImpl.create() : new Audio();
  const modes = loadModes();
  return {
    audio,
    attach: () => {
      if (native) {
        log('audio-session', 'native audio engine');
        return;
      }
      // Declare this page a playback app to WebKit (iOS 17+): without it the
      // WKWebView is suspended in the silent gap between tracks in background.
      log('audio-session', 'adopt playback', { ok: String(adoptPlaybackAudioSession()) });
      const element = audio as HTMLAudioElement;
      if (element.parentNode) return;
      element.setAttribute('hidden', '');
      document.body.appendChild(element);
    },
    initial: {
      queue: loadQueue(),
      shuffle: modes.shuffle,
      repeat: modes.repeat,
      volume: loadVolume(),
      rates: loadRates(),
      sleep: loadSleepTimer(),
    },
    persist: {
      queue: saveQueue,
      modes: saveModes,
      volume: saveVolume,
      rates: saveRates,
      sleep: saveSleepTimer,
    },
    resolveSrc: resolveTrackSrc,
    transcodeSrc: resolveTranscodeSrc,
    session: { userId: () => getSession()?.userId ?? '', subscribe: onSessionChange },
    cast: {
      connected: () => isCastConnected(),
      playing: () => isCastPlaying(),
      subscribe: onCastStateChange,
      load: castTrack,
      toggle: castToggle,
      seek: castSeek,
      stop: stopCast,
    },
    // Live Jellyfin position, with a newer Storyteller (read-along) one winning.
    resumeAt: storytellerResumeSeconds,
    availability: {
      offline: () => readForceOffline() || getReachability() === 'offline',
      downloaded: isDownloaded,
      probe: () => probeServer(),
    },
    notify,
    haptic: () => tap(),
    onAudible: () => {
      if (!native) notifyNativePlaybackStarted();
    },
    random,
    log,
    stallTimeoutMs: STALL_TIMEOUT_MS,
  };
}
