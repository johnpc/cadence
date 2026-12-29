import { useStore } from '../../lib/store';
import { isExtensionEnabled } from '../flags';
import type { AddActions } from './ArtistCard';
import { discoverOverrides, effectiveAvailability } from './discoverOverrides';
import './discover.css';

/** The playlist page's "Missing artists" group: the artists none of whose songs
 * are on Cadence yet, each with Add (whole discography — once it lands, the
 * followed playlist fills in by itself). Shown only where Lidarr can add. */
export function MissingArtists({ names, add }: { names: string[]; add: AddActions }) {
  const overrides = useStore(discoverOverrides);
  if (names.length === 0 || !isExtensionEnabled('requests')) return null;
  return (
    <section className="dmissing" data-testid="discover-missing">
      <h2 className="dmissing__title cad-headline">Missing artists</h2>
      <p className="dmissing__hint cad-meta">
        Not on Cadence yet. Add one and its songs sync into this playlist as they arrive.
      </p>
      {names.map((name) => {
        const adding = effectiveAvailability('NotOnCadence', name, overrides) === 'BeingAdded';
        return (
          <div className="dmissing__row" data-testid="discover-missing-row" key={name}>
            <span className="dmissing__name">{name}</span>
            {adding ? (
              <span
                className="discover-badge discover-badge--compact"
                role="status"
                data-testid="discover-missing-adding"
              >
                <span className="dcard__pulse" aria-hidden="true" />
                Being added
              </span>
            ) : (
              <button
                type="button"
                className="discover-button discover-button--primary discover-button--compact"
                data-testid="discover-missing-add"
                disabled={add.busy(name)}
                onClick={() => void add.addArtist(name)}
              >
                {add.busy(name) ? 'Working…' : 'Add to Cadence'}
              </button>
            )}
          </div>
        );
      })}
    </section>
  );
}
