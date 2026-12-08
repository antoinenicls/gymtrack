/**
 * Contenu de la pastille de serie, commun a la seance, a l'editeur de routine
 * et a l'historique.
 *
 * Seul le CONTENU est partage, pas le conteneur : la pastille est un bouton
 * en seance et dans l'editeur, une simple etiquette dans l'historique, et
 * n'a pas la meme taille partout. Ce qui doit etre identique d'un ecran a
 * l'autre, c'est ce qu'on y lit.
 *
 * Le conteneur doit etre `relative` : la marque d'echec se pose en coin.
 */

import { ArrowDown } from 'lucide-react';
import type { SetType } from '@/types/domain';
import { FAILURE_ICON, TYPE_ICON, isToFailure } from '@/lib/setTypes';
import { cx } from './primitives';

const SIZES = {
  md: { icon: 17, arrow: 16, mark: 'h-4 w-4 -right-1 -top-1', markIcon: 10 },
  sm: { icon: 13, arrow: 13, mark: 'h-3.5 w-3.5 -right-1 -top-1', markIcon: 9 },
} as const;

export function SetBadgeContent({
  set,
  number,
  showType,
  size = 'md',
}: {
  set: { type: SetType; toFailure?: boolean };
  /** Numero affiche. `null` sur un palier de degressive : une fleche. */
  number: number | null;
  /**
   * Faux dans un encadre qui annonce deja le type (une descente) : la
   * pastille y garde le numero, sans quoi la colonne se lisait « 1, ↘, 3 »
   * comme s'il manquait la deuxieme serie.
   */
  showType: boolean;
  size?: keyof typeof SIZES;
}) {
  const s = SIZES[size];
  const Icon = showType ? TYPE_ICON[set.type] : null;

  return (
    <>
      {number === null ? (
        <ArrowDown size={s.arrow} strokeWidth={3} />
      ) : Icon ? (
        <Icon size={s.icon} strokeWidth={2.4} aria-hidden />
      ) : (
        number
      )}
      {isToFailure(set) && <FailureMark className={cx('absolute', s.mark)} iconSize={s.markIcon} />}
    </>
  );
}

/** Pastille rouge de l'echec, en coin de la pastille ou seule dans une ligne. */
export function FailureMark({ className, iconSize = 10 }: { className?: string; iconSize?: number }) {
  return (
    <span
      aria-hidden
      className={cx(
        'pointer-events-none flex items-center justify-center rounded-full bg-red-600 text-white ring-2 ring-canvas',
        className,
      )}
    >
      <FAILURE_ICON size={iconSize} strokeWidth={2.6} />
    </span>
  );
}
