/**
 * Rangement de l'ecran Analyse : ce qu'on garde, et dans quel ordre.
 *
 * L'ordre se change en mode « Déplacer », le meme geste que partout ailleurs
 * dans l'app (et dans StretchTrack) : les cartes fremissent, on en maintient
 * une, on la glisse. Un MODE et pas un glisser permanent : hors de ce mode,
 * un doigt pose sur la liste la fait defiler, et rien d'autre.
 */

import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import type { Settings } from '@/types/domain';
import { Button, Sheet, cx } from '@/ui/primitives';
import { MoveBar, MoveButton, MoveCard, SortableList } from '@/ui/Sortable';
import { moveItem } from '@/lib/moveItem';
import { DEFAULT_HIDDEN, hiddenIds, type AnalysisCardDef } from './cards';

export default function CustomizeSheet({
  open,
  onClose,
  cards,
  settings,
  onChange,
}: {
  open: boolean;
  onClose: () => void;
  /** Toutes les cartes pertinentes, masquees comprises. */
  cards: AnalysisCardDef[];
  settings: Settings;
  onChange: (patch: Partial<Settings> | ((prev: Settings) => Partial<Settings>)) => void;
}) {
  const hidden = hiddenIds(settings);

  /**
   * L'ordre affiche ici fait foi et devient l'ordre enregistre.
   *
   * On repart de la liste TELLE QU'ELLE EST RENDUE, cartes masquees
   * comprises : enregistrer un ordre partiel ferait remonter les cartes
   * masquees en tete le jour ou on les reaffiche.
   */
  const order = cards.map((card) => card.id);

  /**
   * Les deux gestes partent de `prev` et non des props.
   *
   * Lire les reglages recus en props, c'est lire leur valeur au dernier rendu.
   * Deux appuis plus rapproches qu'un redessin de l'ecran Analyse partagent
   * alors le meme etat de depart, calculent le meme patch, et l'un des deux ne
   * fait rien : masquer puis reafficher laissait la carte masquee. Bug
   * reellement vecu, et invisible sur une machine rapide.
   */
  const [moving, setMoving] = useState(false);

  const move = (from: number, to: number): void => {
    if (from === to) return;

    onChange((prev) => {
      // L'ordre enregistre fait foi quand il decrit les memes cartes que
      // celles affichees ; sinon la liste rendue reste la seule reference.
      const stored = prev.analysisOrder;
      const base =
        stored && stored.length === order.length && order.every((id) => stored.includes(id))
          ? [...stored]
          : [...order];

      return { analysisOrder: moveItem(base, from, to) };
    });
  };

  const toggle = (id: string): void => {
    onChange((prev) => {
      const next = new Set(hiddenIds(prev));
      if (next.has(id)) next.delete(id);
      else next.add(id);
      // L'ordre est enregistre en meme temps : c'est ce qui fait qu'une carte
      // masquee par defaut, une fois affichee, le reste.
      return { analysisHidden: [...next], analysisOrder: prev.analysisOrder ?? order };
    });
  };

  return (
    <Sheet
      open={open}
      onClose={() => {
        setMoving(false);
        onClose();
      }}
      title="Personnaliser l’analyse"
      footer={
        moving ? undefined : <Button
          full
          variant="secondary"
          onClick={() => onChange({ analysisHidden: DEFAULT_HIDDEN, analysisOrder: [] })}
        >
          Rétablir l’affichage par défaut
        </Button>
      }
    >
      {moving ? (
        <>
          <MoveBar hint="Maintiens une carte, puis fais-la glisser à sa place." onDone={() => setMoving(false)} />
          <SortableList
            className="pb-2"
            items={cards}
            onMove={move}
            renderItem={(card) => (
              <MoveCard
                title={<span className={cx(hidden.has(card.id) && 'text-ink-3')}>{card.title}</span>}
                detail={hidden.has(card.id) ? 'Masquée' : undefined}
              />
            )}
          />
        </>
      ) : (
        <>
          {cards.length > 1 && (
            <div className="mb-3 flex items-center gap-2">
              <p className="min-w-0 flex-1 text-[13px] leading-snug text-ink-2">
                L’œil affiche ou masque une carte.
              </p>
              <MoveButton onClick={() => setMoving(true)} />
            </div>
          )}
          <ul className="space-y-2 pb-2">
            {cards.map((card) => {
              const isHidden = hidden.has(card.id);

              // Carte masquee : on TEINTE chaque element plutot que de poser une
              // opacite sur toute la ligne. Un fondu uniforme eclaircit un titre
              // presque noir sans jamais le rendre gris, et l'etat se devinait au
              // lieu de se lire. Ici le titre passe en gris franc, la pastille de
              // l'oeil perd sa couleur d'accent, et le fond de la ligne s'efface.
              return (
                <li
                  key={card.id}
                  className={cx(
                    'flex items-center gap-2 rounded-xl border p-2.5 transition-colors duration-200',
                    isHidden ? 'border-line bg-alt/60' : 'border-line bg-surface',
                  )}
                >
                  <button
                    type="button"
                    onClick={() => toggle(card.id)}
                    aria-pressed={!isHidden}
                    aria-label={isHidden ? `Afficher ${card.title}` : `Masquer ${card.title}`}
                    className={cx(
                      'pressable flex h-10 w-10 shrink-0 items-center justify-center rounded-lg transition-colors duration-200',
                      isHidden ? 'bg-line text-ink-3' : 'bg-accent-soft text-accent',
                    )}
                  >
                    {isHidden ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>

                  <div className="min-w-0 flex-1">
                    <p
                      className={cx(
                        'text-[15px] font-semibold transition-colors duration-200',
                        isHidden ? 'text-ink-3' : 'text-ink',
                      )}
                    >
                      {card.title}
                    </p>
                    <p
                      className={cx(
                        'text-[12px] leading-snug transition-colors duration-200',
                        isHidden ? 'text-ink-3' : 'text-ink-2',
                      )}
                    >
                      {card.description}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </Sheet>
  );
}
