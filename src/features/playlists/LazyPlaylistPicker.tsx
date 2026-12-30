import { lazy, Suspense, useEffect, useState, type ComponentProps } from 'react';

const Picker = lazy(() => import('./PlaylistPicker').then((m) => ({ default: m.PlaylistPicker })));

type Props = ComponentProps<typeof import('./PlaylistPicker').PlaylistPicker>;

/**
 * The Add-to-playlist picker, loaded on first open. Every track row owns one,
 * so it must cost nothing until a "…" menu actually asks for it — the sheet UI
 * stays out of the app entry chunk (50 kB gzipped budget, .size-limit.json).
 * The latch keeps it mounted after the first open so the dismiss animates.
 */
export function LazyPlaylistPicker(props: Props) {
  const [armed, setArmed] = useState(props.open);
  useEffect(() => {
    if (props.open) setArmed(true);
  }, [props.open]);
  if (!armed) return null;
  return (
    <Suspense fallback={null}>
      <Picker {...props} />
    </Suspense>
  );
}
