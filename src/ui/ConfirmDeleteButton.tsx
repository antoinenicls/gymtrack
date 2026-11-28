/**
 * Bouton de suppression en deux taps.
 *
 * Premier tap : le bouton s'arme, passe en rouge plein et demande de toucher
 * encore. Second tap : la suppression part. Une feuille de confirmation en plus
 * aurait fait trois gestes pour une action qu'on vient chercher expres, alors
 * qu'un seul tap, a un pouce de « Dupliquer » ou « Partager », effacait une
 * seance sans le vouloir.
 *
 * Le bouton se desarme tout seul apres quelques secondes : un tap egare, puis
 * un autre bien plus tard, ne doit pas compter comme une confirmation.
 */

import { useEffect, useState, type ReactNode } from 'react';
import { Trash2 } from 'lucide-react';
import { Button } from './primitives';

const DISARM_AFTER_MS = 4000;

export function ConfirmDeleteButton({
  label,
  confirmLabel = 'Toucher pour confirmer',
  onConfirm,
  full = true,
  icon = <Trash2 size={16} strokeWidth={2.2} />,
}: {
  label: string;
  confirmLabel?: string;
  onConfirm: () => void;
  full?: boolean;
  icon?: ReactNode;
}) {
  const [armed, setArmed] = useState(false);

  useEffect(() => {
    if (!armed) return undefined;
    const timer = window.setTimeout(() => setArmed(false), DISARM_AFTER_MS);
    return () => window.clearTimeout(timer);
  }, [armed]);

  return (
    <Button
      variant={armed ? 'dangerStrong' : 'danger'}
      full={full}
      aria-live="polite"
      onClick={() => {
        if (armed) {
          setArmed(false);
          onConfirm();
        } else {
          setArmed(true);
        }
      }}
    >
      {icon}
      {armed ? confirmLabel : label}
    </Button>
  );
}
