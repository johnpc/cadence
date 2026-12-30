import { useEffect, useState } from 'react';

/** Native Capacitor fires keyboardWillShow/Hide — the very events Ionic's tab bar
 * listens to when it hides itself, so anything keyed off these moves in lockstep
 * with the tab bar. Ionic re-broadcasts ionKeyboardDidShow/Hide for native AND
 * mobile web (visual-viewport shrink), so the web build gets the same signal. */
const OPEN_EVENTS = ['keyboardWillShow', 'ionKeyboardDidShow'];
const CLOSE_EVENTS = ['keyboardWillHide', 'ionKeyboardDidHide'];

/** True while the on-screen keyboard is up. */
export function useKeyboardOpen(): boolean {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const show = () => setOpen(true);
    const hide = () => setOpen(false);
    for (const name of OPEN_EVENTS) window.addEventListener(name, show);
    for (const name of CLOSE_EVENTS) window.addEventListener(name, hide);
    return () => {
      for (const name of OPEN_EVENTS) window.removeEventListener(name, show);
      for (const name of CLOSE_EVENTS) window.removeEventListener(name, hide);
    };
  }, []);
  return open;
}
