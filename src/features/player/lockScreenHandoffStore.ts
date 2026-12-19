import { createStoredValue } from '../../lib/store';

/**
 * Whether the web player hands the OS lock screen to the native layer while it
 * sits paused in the background on iOS (see integrations/lockScreenHandoff).
 * On by default; a Settings → Diagnostics switch turns it off, so a device
 * where the handoff misbehaves can fall back to the old behaviour in one tap.
 */
export const lockScreenHandoff = createStoredValue<boolean>({
  key: 'cadence.lockscreen.handoff',
  parse: (raw) => raw !== 'off',
  serialize: (on) => (on ? 'on' : 'off'),
});
