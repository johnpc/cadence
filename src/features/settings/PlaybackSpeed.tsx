import { usePlayer } from '../player/usePlayer';
import { PLAYBACK_RATES } from '../player/playbackPrefs';
import { MEDIA_KINDS, type MediaKind } from '../player/mediaKind';
import './optionPills.css';

const KIND_LABEL: Record<MediaKind, string> = { music: 'Music', audiobook: 'Audiobooks' };

/** Settings "Playback speed": one preset row per media kind. Music and
 * audiobooks each remember their own speed — a 1.5× book never speeds up the
 * next album — and the same presets are a tap away in each player. Persisted
 * per device. */
export function PlaybackSpeed() {
  const { rates, setRateFor } = usePlayer();
  return (
    <section className="opt-pills">
      <h2 className="opt-pills__title cad-kicker">Playback speed</h2>
      {MEDIA_KINDS.map((kind) => (
        <div key={kind} className="opt-pills__row">
          <span className="opt-pills__row-label cad-meta" id={`speed-${kind}-label`}>
            {KIND_LABEL[kind]}
          </span>
          <div
            className="opt-pills__options"
            role="group"
            aria-labelledby={`speed-${kind}-label`}
            data-testid={`speed-${kind}`}
          >
            {PLAYBACK_RATES.map((r) => {
              const on = rates[kind] === r;
              return (
                <button
                  key={r}
                  type="button"
                  className={
                    on ? 'opt-pills__option opt-pills__option--active' : 'opt-pills__option'
                  }
                  aria-pressed={on}
                  data-testid={`speed-${kind}-${r}`}
                  onClick={() => setRateFor(kind, r)}
                >
                  {r === 1 ? 'Normal' : `${r}×`}
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </section>
  );
}
