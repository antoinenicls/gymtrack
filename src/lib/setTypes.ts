/**
 * Presentation des types de serie, en un seul endroit.
 *
 * La pastille se lit sur trois ecrans (la seance en cours, l'editeur de
 * routine, l'historique) et elle doit y etre RIGOUREUSEMENT identique : c'est
 * un code appris une fois, et une courbe bleue ici mais grise ailleurs oblige a le
 * reapprendre a chaque ecran. Ces tables etaient deja dupliquees a l'identique
 * a deux endroits ; une troisieme copie aurait fini par diverger.
 */

import { Flame, Repeat, Skull, TrendingDown, type LucideIcon } from 'lucide-react';
import type { SetType } from '@/types/domain';

/**
 * Pictogramme de la pastille. Une serie normale garde son NUMERO.
 *
 * Des dessins plutot que des lettres : « W », « D » et « F » etaient les
 * initiales ANGLAISES (warm-up, drop, failure), indechiffrables en francais,
 * et le francais ne donnait pas mieux, « échauffement » et « échec »
 * commencant tous deux par É. Une flamme qui chauffe, une courbe qui
 * descend : ca se comprend sans legende.
 *
 * Le type historique 'echec' n'a pas de pictogramme ici : c'est une serie de
 * travail ordinaire menee a l'echec, elle garde son numero et porte la marque
 * d'echec comme n'importe quelle autre (voir `FAILURE_ICON`).
 */
export const TYPE_ICON: Record<SetType, LucideIcon | null> = {
  normale: null,
  echauffement: Flame,
  drop: TrendingDown,
  echec: null,
  myo: Repeat,
};

/**
 * Marque de l'echec, posee en coin de pastille.
 *
 * En coin et non A LA PLACE du contenu : l'echec est un drapeau qui se cumule
 * avec le type (une degressive menee a l'echec), et la serie garde ainsi son
 * numero et son type lisibles en meme temps.
 */
export const FAILURE_ICON: LucideIcon = Skull;

export const TYPE_STYLE: Record<SetType, string> = {
  normale: 'bg-alt text-ink',
  echauffement: 'bg-pr-soft text-pr',
  drop: 'bg-accent-soft text-accent',
  // Meme allure qu'une serie normale : l'echec se lit sur sa marque en coin,
  // a l'identique du drapeau `toFailure` qui l'a remplace.
  echec: 'bg-alt text-ink',
  myo: 'bg-purple-50 text-purple-600',
};

/**
 * Une serie a-t-elle ete menee jusqu'a l'echec ?
 *
 * Deux ecritures pour la meme chose, et c'est assume : le type historique
 * 'echec' porte l'information sur toutes les seances deja enregistrees, et le
 * drapeau `toFailure` la porte sur les nouvelles, ou elle peut se combiner
 * avec une degressive. Tout l'affichage passe par ici, donc les deux se lisent
 * pareil a l'ecran.
 */
export function isToFailure(set: { type: SetType; toFailure?: boolean }): boolean {
  return set.toFailure === true || set.type === 'echec';
}

/**
 * Reporte les marques d'une serie qui ne tiennent pas dans son `type`.
 *
 * Existe parce qu'elles se perdaient : une seance passe par cinq conversions
 * (routine vers seance, seance vers routine, report des ecarts, export et
 * import d'un programme) et chacune reconstruisait ses series champ par champ,
 * en n'y recopiant que le `type`. Une descente configuree a l'echec et separee
 * de la suivante repartait donc soudee et sans son echec des qu'on lancait la
 * seance : tout le travail de configuration disparaissait au moment precis ou
 * il servait.
 *
 * On n'ecrit que ce qui est VRAI : une marque absente reste absente, plutot
 * que d'inscrire `false` partout dans des donnees deja enregistrees.
 */
export function carrySetMarks(set: { toFailure?: boolean; dropStart?: boolean }): {
  toFailure?: boolean;
  dropStart?: boolean;
} {
  return {
    ...(set.toFailure === true ? { toFailure: true } : {}),
    ...(set.dropStart === true ? { dropStart: true } : {}),
  };
}

/**
 * Intitule, pour les colonnes, les listes et les infobulles.
 *
 * Court par necessite : il s'affiche dans la colonne la plus etroite de
 * l'editeur de routine. « Série normale » y prenait deux lignes pour ne rien
 * dire de plus que « Normale », sur le type justement le plus frequent.
 */
export const TYPE_LABEL: Record<SetType, string> = {
  normale: 'Normale',
  echauffement: 'Échauffement',
  drop: 'Dégressive',
  echec: 'À l’échec',
  myo: 'Myo-reps',
};
