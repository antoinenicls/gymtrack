/**
 * Champ de duree, saisi « facon micro-ondes » (cf. `lib/tracking`).
 *
 * Meme contrat que `useDecimalInput` : la frappe en cours est gardee telle
 * quelle tant que le champ a le focus, la valeur est publiee a chaque chiffre,
 * et l'affichage canonique (« 1:30 ») revient en sortant.
 */

import { useState } from 'react';
import {
  digitsToSeconds,
  durationDigits,
  formatDigits,
  formatSetDuration,
  secondsToDigits,
} from '@/lib/tracking';

export function useDurationInput({
  value,
  onChange,
}: {
  value: number | null | undefined;
  onChange: (seconds: number | null) => void;
}): {
  value: string;
  onChange: (event: React.ChangeEvent<HTMLInputElement>) => void;
  onFocus: (event: React.FocusEvent<HTMLInputElement>) => void;
  onBlur: () => void;
} {
  // Chiffres du cadran pendant la saisie ; null hors saisie.
  const [draft, setDraft] = useState<string | null>(null);

  return {
    value:
      draft !== null
        ? formatDigits(draft)
        : value === null || value === undefined || value <= 0
          ? ''
          : formatSetDuration(value),
    onChange: (event) => {
      const digits = durationDigits(event.currentTarget.value);
      setDraft(digits);
      onChange(digitsToSeconds(digits));
    },
    onFocus: (event) => {
      // Tout selectionne, comme les autres cellules : la premiere frappe
      // remplace. Le cadran repart des chiffres de la valeur enregistree.
      setDraft(secondsToDigits(value));
      event.currentTarget.select();
    },
    onBlur: () => setDraft(null),
  };
}
