import { lazy, Suspense, useEffect, useState } from 'react';

const Sheet = lazy(() => import('./SleepSheet').then((m) => ({ default: m.SleepSheet })));

/**
 * The sleep sheet, loaded on first open — its options only matter once a
 * listener taps the moon, so they stay out of the app entry chunk (50 kB
 * gzipped budget, see .size-limit.json). Latched after the first open so the
 * dismiss animation still plays.
 */
export function LazySleepSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [armed, setArmed] = useState(open);
  useEffect(() => {
    if (open) setArmed(true);
  }, [open]);
  if (!armed) return null;
  return (
    <Suspense fallback={null}>
      <Sheet open={open} onClose={onClose} />
    </Suspense>
  );
}
