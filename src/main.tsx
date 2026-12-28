import React from 'react';
import { Capacitor } from '@capacitor/core';
import { startLikeOutboxSync } from './features/library/likeOutboxSync';
import { queryClient } from './lib/queryClient';
import { createRoot } from 'react-dom/client';
import App from './App';
import { initTheme } from './features/theme/initTheme';
import { initInstallPrompt } from './lib/installPrompt';
import { registerServiceWorker } from './lib/registerServiceWorker';
import { hydrateDownloads } from './features/downloads/hydrateDownloads';
import { preloadNativeAudio } from './features/player/engine/nativeAudioRegistry';

// Apply the stored palette before first paint so there's no theme flash.
initTheme();

// Capture the PWA install prompt so Settings can offer an Install button.
initInstallPrompt();

// Register the PWA service worker — web only; NEVER in the native app (see the
// function's note: an SW on the Capacitor WKWebView can black-screen after an
// app update by serving a stale shell).
registerServiceWorker();

// Diagnostics wiring is not needed for first paint — load it in its own chunk
// after boot so it stays out of the entry bundle. Sets up the opt-in uploader
// (inert unless enabled + configured) and the iOS native→JS log bridge.
void import('./lib/diagnostics/initDiagnostics').then((m) => m.initDiagnostics());

// Send likes made offline (kept on disk) whenever the server is reachable again.
startLikeOutboxSync(queryClient);
// Record plays made offline the same way (they also cover what the iOS native
// reporter missed). Not needed for first paint: its own chunk keeps the entry
// inside its size budget.
void import('./features/player/playOutboxSync').then((m) => m.startPlayOutboxSync(queryClient));

// iOS app: index downloads the background URLSession finished while the web
// layer was away, and re-attach to the ones still running (own chunk; native only).
if (Capacitor.isNativePlatform()) {
  void import('./features/downloads/nativeDownloadResume').then((m) =>
    m.startNativeDownloadResume(),
  );
}

// The offline index lives in IndexedDB; load it before the first render so an
// offline launch sees its downloads (bounded — see hydrateDownloads). The iOS
// app also needs its native audio mirror (own chunk) before the engine exists.
const container = document.getElementById('root');
const root = createRoot(container!);
void Promise.all([hydrateDownloads(), preloadNativeAudio().catch(() => undefined)]).finally(() =>
  root.render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  ),
);

// The service worker (app-shell precache + offline + auto-update) is registered
// by vite-plugin-pwa's injected script — see VitePWA config in vite.config.ts.
