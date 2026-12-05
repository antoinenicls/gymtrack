/**
 * Pieces communes a toutes les listes qu'on reordonne (seances, dossiers,
 * exercices d'une seance ou d'une routine, cartes d'analyse) : le bouton
 * « Déplacer », la barre du mode deplacement, le decalage qui fait fremir
 * chaque carte a son propre rythme, et la liste elle-meme.
 *
 * Repris de StretchTrack, pour que le geste soit le meme dans les deux apps :
 * « Déplacer », les cartes fremissent, on en maintient une, on la glisse, OK.
 * Il remplace les paires de fleches haut / bas, qui demandaient un appui par
 * cran et ne montraient jamais ou l'on allait.
 */

import type { CSSProperties, ReactNode } from 'react';
import { ArrowUpDown, Check, GripVertical } from 'lucide-react';
import { Button, cx } from './primitives';
import { useSortable } from './useSortable';

/** Decalage et duree propres a chaque carte : pas deux cartes en rythme. */
export function jiggleStyle(index: number): CSSProperties {
  return {
    animationDelay: `-${((index * 0.37) % 1) * 0.28}s`,
    animationDuration: index % 2 === 0 ? '0.28s' : '0.31s',
  };
}

export function MoveButton({ onClick }: { onClick: () => void }) {
  return (
    <Button variant="tinted" className="h-9 min-h-0 shrink-0 gap-1 px-3.5 text-[14px]" onClick={onClick}>
      <ArrowUpDown size={15} strokeWidth={2.6} />
      Déplacer
    </Button>
  );
}

/** Remplace l'en-tete de la liste tant qu'on deplace : la consigne, et OK pour finir. */
export function MoveBar({ hint, onDone }: { hint: string; onDone: () => void }) {
  return (
    <div className="mb-3 flex items-center gap-3 rounded-2xl bg-accent-soft px-3.5 py-2.5 animate-fade-in">
      <ArrowUpDown size={18} strokeWidth={2.4} className="shrink-0 text-accent" />
      <p className="min-w-0 flex-1 text-[13px] font-semibold leading-snug text-accent">{hint}</p>
      <Button className="h-9 min-h-0 shrink-0 gap-1 px-4 text-[14px]" onClick={onDone}>
        <Check size={16} strokeWidth={3} />
        OK
      </Button>
    </div>
  );
}

/**
 * Liste en mode « Déplacer » : chaque element fremit, se maintient et se
 * glisse. Une instance par liste, ce qui permet d'en avoir plusieurs a l'ecran
 * (une par dossier) sans qu'un element passe de l'une a l'autre.
 */
export function SortableList<T extends { id: string }>({
  items,
  onMove,
  renderItem,
  className,
}: {
  items: T[];
  onMove: (from: number, to: number) => void;
  renderItem: (item: T, index: number) => ReactNode;
  className?: string;
}) {
  const { dragging, bind } = useSortable({ enabled: true, onMove });
  return (
    <ul className={cx('space-y-2', className)}>
      {items.map((item, index) => {
        const { ref, onPointerDown, style } = bind(index);
        return (
          <li key={item.id} ref={ref} onPointerDown={onPointerDown} style={style}>
            <div
              className={cx('rounded-card', dragging === index ? 'lifted' : 'jiggle')}
              style={jiggleStyle(index)}
            >
              {renderItem(item, index)}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/** Carte compacte d'un element a deplacer : ce qu'il est, et la poignee. */
export function MoveCard({
  leading,
  title,
  detail,
}: {
  leading?: ReactNode;
  title: ReactNode;
  detail?: ReactNode;
}) {
  return (
    <div className="card flex items-center gap-3 px-3 py-2.5">
      {leading}
      <span className="min-w-0 flex-1">
        <span className="block truncate font-display text-[16px] font-extrabold leading-snug tracking-[-0.02em]">
          {title}
        </span>
        {detail && <span className="block truncate text-[13px] text-ink-2">{detail}</span>}
      </span>
      <GripVertical size={22} strokeWidth={2.2} className="shrink-0 text-ink-3" aria-hidden />
    </div>
  );
}
