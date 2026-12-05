/**
 * Exercices d'une seance (en cours comme en modification) en mode
 * « Déplacer ».
 *
 * Les gros blocs de series laissent place a une liste COMPACTE : toute la
 * seance tient a l'ecran, et l'on voit ou l'exercice atterrit par rapport aux
 * autres. On maintient une carte, elle se souleve, on la glisse, les autres
 * s'ecartent. OK rend les blocs.
 *
 * Remplace la feuille « Réorganiser les exercices » et ses fleches haut / bas,
 * qui demandaient un appui par cran.
 */

import { MoveBar, MoveCard, SortableList } from '@/ui/Sortable';
import { SupersetTag } from '@/ui/SupersetGroup';

export interface MoveItem {
  id: string;
  name: string;
  /** Ligne secondaire : nombre de series, repos… */
  detail: string;
  /** Rang dans le superset (« A1 »), ou null hors superset. */
  supersetTag: string | null;
}

export default function ExerciseMoveList({
  items,
  onMove,
  onDone,
}: {
  /** Dans l'ordre affiche a l'ecran. */
  items: MoveItem[];
  onMove: (from: number, to: number) => void;
  onDone: () => void;
}) {
  return (
    <div className="px-4 pt-4">
      <MoveBar hint="Maintiens un exercice, puis fais-le glisser à sa place." onDone={onDone} />
      <SortableList
        items={items}
        onMove={onMove}
        renderItem={(item, index) => (
          <MoveCard
            leading={
              // Le rang dit ou l'on en est dans la seance ; le rang de
              // superset suit l'exercice, pour que casser un enchainement en
              // le deplacant se voie ici et ne se decouvre pas apres.
              <span className="flex shrink-0 items-center gap-1.5">
                <span className="num flex h-7 w-7 items-center justify-center rounded-full bg-alt text-[13px] font-bold text-ink-2">
                  {index + 1}
                </span>
                <SupersetTag tag={item.supersetTag} />
              </span>
            }
            title={item.name}
            detail={item.detail}
          />
        )}
      />
    </div>
  );
}
