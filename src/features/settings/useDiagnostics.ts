import { useCallback, useSyncExternalStore } from 'react';
import {
  diagnosticsEnabled,
  setDiagnosticsEnabled,
  diagnosticsEntries,
  clearDiagnostics,
  onDiagnosticsChange,
} from '../../lib/diagnostics/diagnosticsStore';
import {
  diagnosticsUploadEnabled,
  setDiagnosticsUploadEnabled,
  onDiagnosticsUploadChange,
} from '../../lib/diagnostics/diagnosticsUploadStore';
import {
  diagnosticsEndpoint,
  diagnosticsUploadConfigured,
} from '../../lib/diagnostics/diagnosticsConfig';
import { formatEntry } from '../../lib/diagnostics/diagnosticsTypes';
import { hasNowPlayingBridge } from '../nowplaying/nowPlayingBridge';
import { lockScreenHandoff } from '../player/lockScreenHandoffStore';

/** Drives the Settings → Diagnostics section: the on-device capture toggle, the
 * upload opt-in, the live entry list, and copy/clear. */
export function useDiagnostics() {
  const enabled = useSyncExternalStore(onDiagnosticsChange, diagnosticsEnabled);
  const uploadEnabled = useSyncExternalStore(onDiagnosticsUploadChange, diagnosticsUploadEnabled);
  const entries = useSyncExternalStore(onDiagnosticsChange, diagnosticsEntries);
  const handoff = useSyncExternalStore(lockScreenHandoff.subscribe, lockScreenHandoff.get);

  const asText = useCallback(() => entries.map(formatEntry).join('\n'), [entries]);

  return {
    enabled,
    setEnabled: setDiagnosticsEnabled,
    uploadEnabled,
    setUploadEnabled: setDiagnosticsUploadEnabled,
    uploadConfigured: diagnosticsUploadConfigured(),
    endpoint: diagnosticsEndpoint(),
    entries,
    clear: clearDiagnostics,
    asText,
    /** The iOS lock-screen handoff switch — only meaningful in the native app. */
    handoffAvailable: hasNowPlayingBridge(),
    handoff,
    setHandoff: lockScreenHandoff.set,
  };
}
