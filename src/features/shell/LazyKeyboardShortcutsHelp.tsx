import { lazy, Suspense, useEffect, useState } from 'react';

const Help = lazy(() =>
  import('./KeyboardShortcutsHelp').then((m) => ({ default: m.KeyboardShortcutsHelp })),
);

/**
 * The "?" keyboard-shortcuts overlay, loaded on first open. It is a desktop
 * on-demand surface, so its modal + shortcut table stay out of the app entry
 * chunk (50 kB gzipped budget, see .size-limit.json). The latch keeps it
 * mounted after the first open so the dismiss animation still plays.
 */
export function LazyKeyboardShortcutsHelp({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [armed, setArmed] = useState(open);
  useEffect(() => {
    if (open) setArmed(true);
  }, [open]);
  if (!armed) return null;
  return (
    <Suspense fallback={null}>
      <Help open={open} onClose={onClose} />
    </Suspense>
  );
}
