/**
 * Choix de la facon de noter les series d'un exercice : charge et reps, duree,
 * ou tapis. Sert a la creation d'un exercice et sur sa fiche.
 */

import type { TrackingMode } from '@/types/domain';
import { TRACKING_HINT, TRACKING_LABEL, TRACKING_MODES } from '@/lib/tracking';
import { cx } from '@/ui/primitives';

export default function TrackingPicker({
  value,
  onChange,
}: {
  value: TrackingMode;
  onChange: (mode: TrackingMode) => void;
}) {
  return (
    <div>
      <div role="radiogroup" aria-label="Séries notées en" className="flex flex-wrap gap-1.5">
        {TRACKING_MODES.map((mode) => (
          <button
            key={mode}
            type="button"
            role="radio"
            aria-checked={value === mode}
            onClick={() => onChange(mode)}
            className={cx(
              'min-h-[38px] rounded-pill px-3.5 text-[13px] font-semibold transition-colors duration-200',
              value === mode ? 'bg-accent text-white' : 'bg-alt text-ink-2',
            )}
          >
            {TRACKING_LABEL[mode]}
          </button>
        ))}
      </div>
      <p className="mt-1.5 text-[13px] leading-relaxed text-ink-3">{TRACKING_HINT[value]}</p>
    </div>
  );
}
