/**
 * Menu « … » d'un exercice pendant la seance.
 *
 * Contient aussi la suggestion de surcharge progressive : c'est le moment
 * naturel pour la lire, une fois l'exercice termine et avant de passer au
 * suivant.
 */

import { useMemo } from 'react';
import { ArrowUpDown, Flame, Trash2 } from 'lucide-react';
import type { Exercise, Workout } from '@/types/domain';
import { useWorkoutStore } from './workoutStore';
import { suggestProgression } from '@/lib/progression';
import { trackingOf } from '@/lib/tracking';
import { Banner, Button, Sheet } from '@/ui/primitives';
import RestPicker from './RestPicker';
import { ConfirmDeleteButton } from '@/ui/ConfirmDeleteButton';

export default function ExerciseMenu({
  entryId,
  workout,
  exercises,
  onClose,
  onMove,
}: {
  entryId: string | null;
  workout: Workout;
  exercises: Map<string, Exercise>;
  onClose: () => void;
  /** Passe la seance en mode « Déplacer ». */
  onMove: () => void;
}) {
  const store = useWorkoutStore();
  const entry = entryId ? workout.entries.find((e) => e.id === entryId) : undefined;
  const exercise = entry ? exercises.get(entry.exerciseId) : undefined;

  const suggestion = useMemo(
    () =>
      entry
        ? suggestProgression({
            entry,
            targetSets: null,
            targetReps: null,
            usesBar: exercise?.equipment === 'barre',
          })
        : null,
    [entry, exercise],
  );

  if (!entry) return null;

  // L'echauffement se calcule sur une charge : rien a generer pour une duree.
  const timed = trackingOf(exercise) !== 'reps';

  return (
    <Sheet open onClose={onClose} title={exercise?.name ?? 'Exercice'}>
      <div className="space-y-5 pb-2">
        {/* Surcharge progressive : la suggestion vient toujours avec le
            chiffre qui l'a declenchee. */}
        {suggestion && suggestion.kind !== 'donnees-insuffisantes' && (
          <div>
            <p className="section-label mb-2">Prochaine fois</p>
            <Banner tone={suggestion.kind === 'recul' ? 'pr' : 'accent'}>
              <strong className="block font-display text-[14px]">{suggestion.message}</strong>
              <span className="mt-1 block opacity-90">{suggestion.reason}</span>
            </Banner>
          </div>
        )}

        <div>
          <p className="section-label mb-2">Temps de repos</p>
          <RestPicker
            valueSec={entry.restSec}
            onChange={(seconds) => void store.setEntryRest(entry.id, seconds)}
          />
        </div>

        <div className="space-y-2">
          {!timed && (
            <Button
              variant="secondary"
              full
              onClick={() => {
                void store.addWarmupSets(entry.id);
                onClose();
              }}
            >
              <Flame size={17} strokeWidth={2.2} />
              Générer l’échauffement
            </Button>
          )}

          {/* Pas de fleches ici : monter un exercice depuis son propre menu
              revenait a le bouger a l'aveugle, la feuille cachant justement
              les exercices par rapport auxquels on voulait le placer. Ce
              bouton ferme le menu et ouvre le mode « Déplacer », ou toute la
              seance tient a l'ecran, comme le bouton du bas de la seance. */}
          {workout.entries.length > 1 && (
            <Button
              variant="secondary"
              full
              onClick={() => {
                onClose();
                onMove();
              }}
            >
              <ArrowUpDown size={17} strokeWidth={2.2} />
              Déplacer les exercices
            </Button>
          )}
          {/* En deux taps, comme la suppression d'une serie : retirer un
              exercice efface d'un coup toutes ses series, faites comprises.
              Le premier tap passe le bouton au rouge plein. */}
          <ConfirmDeleteButton
            label="Retirer de la séance"
            confirmLabel="Toucher encore pour retirer"
            icon={<Trash2 size={17} strokeWidth={2.2} />}
            onConfirm={() => {
              void store.removeEntry(entry.id);
              onClose();
            }}
          />
        </div>

        {!timed && (
        <p className="text-[13px] leading-relaxed text-ink-3">
          L’échauffement se calcule à partir de ta première série effective : 50 % puis 80 %,
          arrondis à une charge réellement chargeable sur ta barre. Deux séries au maximum, pour
          ne pas y passer la séance.
        </p>
        )}
      </div>
    </Sheet>
  );
}
