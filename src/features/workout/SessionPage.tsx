/**
 * Ecran Seance : lanceur quand rien n'est en cours, log en direct sinon.
 *
 * La structure du mode « en cours » suit la capture Strong fournie par
 * l'utilisateur. Seules les couleurs et la typographie viennent de la landing.
 */

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowUpDown,
  Check,
  ChevronDown,
  ChevronRight,
  Disc,
  FolderInput,
  FolderPlus,
  GripVertical,
  Copy,
  Pencil,
  ListChecks,
  MoreHorizontal,
  Plus,
  Share,
  Trash2,
} from 'lucide-react';
import type {
  Exercise,
  Routine,
  RoutineFolder,
  Settings,
  Workout,
  WorkoutSet,
} from '@/types/domain';
import {
  exerciseRepo,
  folderRepo,
  routineRepo,
  settingsRepo,
  workoutRepo,
} from '@/services/repositories';
import { useExerciseRevision } from '@/services/useExerciseRevision';
import { sessionClockStart, useWorkoutStore } from './workoutStore';
import { prFeedback, tapFeedback } from '@/services/feedback';
import { entryWorkingSetCount, formatElapsed, loggedSets, workoutVolume } from '@/lib/metrics';
import { setGroups } from '@/lib/dropset';
import { isToFailure } from '@/lib/setTypes';
import { timeAgo } from '@/lib/timeAgo';
import { Banner, Button, EmptyState, PageTitle, Sheet, cx } from '@/ui/primitives';
import { useAutoGrow } from '@/ui/useAutoGrow';
import { MoveBar, MoveCard, SortableList, jiggleStyle } from '@/ui/Sortable';
import { useSortable } from '@/ui/useSortable';
import { moveItem } from '@/lib/moveItem';
import { ConfirmDeleteButton } from '@/ui/ConfirmDeleteButton';
import ExerciseBlock from './ExerciseBlock';
import ExercisePicker from '@/features/exercises/ExercisePicker';
import ExerciseDetailSheet from '@/features/exercises/ExerciseDetailSheet';
import { supersetLetters, supersetRuns } from '@/lib/superset';
import { SupersetGroup } from '@/ui/SupersetGroup';
import PlateCalculator from './PlateCalculator';
import ExerciseMenu from './ExerciseMenu';
import ExerciseMoveList, { type MoveItem } from './ExerciseMoveList';
import FinishSummary from './FinishSummary';
import ImportProgramSheet from '@/features/programs/ImportProgramSheet';
import ShareProgramSheet from '@/features/programs/ShareProgramSheet';
import SetMenu from './SetMenu';
import SessionBusySheet from './SessionBusySheet';

export default function SessionPage() {
  const workout = useWorkoutStore((s) => s.workout);
  /**
   * Seance repliee : l'ecran repasse au lanceur, la seance n'est plus qu'une
   * barre en bas (cf. MiniSessionBar). Le lanceur apprend au passage qu'un
   * entrainement tourne, pour ne pas proposer d'en ecraser un.
   */
  const minimized = useWorkoutStore((s) => s.minimized);
  /**
   * Le recapitulatif de fin vit ICI et non dans LiveWorkout.
   *
   * finish() met la seance a null, ce qui demonte LiveWorkout dans la foulee :
   * un etat local y serait detruit avant d'avoir pu s'afficher, et le bouton
   * « Terminer » semblait ne rien faire. Bug reellement vecu.
   */
  const [finished, setFinished] = useState<Workout | null>(null);

  /**
   * Jeton de rafraichissement de la liste des seances enregistrees.
   *
   * Le lanceur est deja monte quand le recapitulatif s'affiche : `finish()`
   * met la seance a null, donc `SessionLauncher` se monte et charge ses
   * routines AVANT que l'athlete n'ait touche au recapitulatif. Tout ce qu'il
   * y fait ensuite (enregistrer la seance improvisee, reporter les
   * changements dans une routine existante) restait donc invisible derriere,
   * et « Mes séances » affichait encore « Aucune séance enregistrée » alors
   * que la routine venait d'etre ecrite. On relit a la fermeture.
   */
  const [refreshToken, setRefreshToken] = useState(0);

  return (
    <>
      {workout && !minimized ? (
        <LiveWorkout workout={workout} onFinished={setFinished} />
      ) : (
        <SessionLauncher refreshToken={refreshToken} activeWorkout={workout} />
      )}
      {finished && (
        <FinishSummary
          workout={finished}
          onClose={() => {
            setFinished(null);
            setRefreshToken((n) => n + 1);
          }}
        />
      )}
    </>
  );
}

/* -------------------------------------------------------------------------- */
/* Lanceur                                                                     */
/* -------------------------------------------------------------------------- */

function SessionLauncher({
  refreshToken,
  activeWorkout,
}: {
  refreshToken: number;
  /** Seance repliee, s'il y en a une. Elle interdit d'en lancer une autre. */
  activeWorkout: Workout | null;
}) {
  const navigate = useNavigate();
  const startEmpty = useWorkoutStore((s) => s.startEmpty);
  const startFromRoutine = useWorkoutStore((s) => s.startFromRoutine);
  const setMinimized = useWorkoutStore((s) => s.setMinimized);
  /** Ouverte quand on tape « Lancer » alors qu'une seance tourne deja. */
  const [busyOpen, setBusyOpen] = useState(false);

  const [routines, setRoutines] = useState<Routine[]>([]);
  const [folders, setFolders] = useState<RoutineFolder[]>([]);
  const [importOpen, setImportOpen] = useState(false);
  /** Seances en cours de partage (feuille ouverte tant que non vide). */
  const [sharing, setSharing] = useState<Routine[]>([]);
  const [folderSheet, setFolderSheet] = useState<RoutineFolder | 'nouveau' | null>(null);
  /** Menu des actions secondaires sur la liste des seances. */
  const [listMenu, setListMenu] = useState(false);
  /**
   * Menu « … » d'une carte de seance. La seance visee survit a la fermeture :
   * la feuille reste montee le temps de son animation de sortie, et se vider
   * sous les yeux pendant qu'elle descend ferait un flash disgracieux.
   */
  const [routineMenu, setRoutineMenu] = useState<Routine | null>(null);
  const [routineMenuOpen, setRoutineMenuOpen] = useState(false);
  /**
   * Dossiers replies, memorises dans les reglages.
   *
   * Un dossier neuf s'ouvre : on range pour s'y retrouver, pas pour cacher.
   * Mais un dossier qu'on a REPLIE le reste, en changeant d'onglet comme en
   * rouvrant l'app, sinon le rangement se defait a chaque retour et le geste
   * est a refaire indefiniment.
   */
  const [collapsed, setCollapsed] = useState<string[]>([]);
  /**
   * Mode selection, active explicitement. Hors de ce mode un tap ouvre la
   * seance : c'est le geste de tous les jours, il ne doit pas passer derriere
   * une case a cocher.
   */
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [bulkAction, setBulkAction] = useState<'supprimer' | 'deplacer' | null>(null);
  /**
   * Mode « Déplacer », lui aussi explicite, comme dans StretchTrack : les
   * cartes fremissent, on en maintient une et on la glisse a sa place. Les
   * seances se deplacent dans leur dossier, les dossiers entre eux (on les
   * saisit par leur titre). « Lancer » disparait le temps du rangement :
   * lancer une seance par erreur en voulant la deplacer serait le pire des
   * echanges.
   */
  const [ordering, setOrdering] = useState(false);
  const folderSort = useSortable({
    enabled: ordering,
    onMove: (from, to) => void moveFolder(from, to),
  });

  /**
   * Tout arrive ENSEMBLE, en une seule fournee.
   *
   * Les dossiers et leur etat replie se posent dans le meme rendu : charges
   * separement, la liste s'affichait un instant toute depliee avant de se
   * refermer sous les yeux.
   */
  const load = useCallback(() => {
    void (async () => {
      const [loadedRoutines, loadedFolders, settings] = await Promise.all([
        routineRepo.all(),
        folderRepo.all(),
        settingsRepo.get(),
      ]);
      setRoutines(loadedRoutines);
      setFolders(loadedFolders);
      // On oublie au passage les dossiers supprimes depuis : leur identifiant
      // ne designe plus rien et n'a pas a survivre dans les reglages.
      setCollapsed(
        (settings.collapsedFolders ?? []).filter((id) => loadedFolders.some((f) => f.id === id)),
      );
    })();
  }, []);

  /** Replie ou deplie un dossier, et s'en souvient. */
  const toggleFolder = (folderId: string): void => {
    setCollapsed((current) => {
      const next = current.includes(folderId)
        ? current.filter((id) => id !== folderId)
        : [...current, folderId];
      void settingsRepo.patch({ collapsedFolders: next });
      return next;
    });
  };

  // `refreshToken` en dependance : c'est ce qui fait relire la liste quand le
  // recapitulatif de fin de seance se ferme, sans remonter tout l'ecran.
  useEffect(load, [load, refreshToken]);

  const toggleSelected = (id: string): void =>
    setSelected((current) =>
      current.includes(id) ? current.filter((x) => x !== id) : [...current, id],
    );

  const leaveSelection = (): void => {
    setSelecting(false);
    setSelected([]);
    setBulkAction(null);
  };

  const deleteSelected = async (): Promise<void> => {
    for (const id of selected) await routineRepo.remove(id);
    leaveSelection();
    load();
  };

  /**
   * Copie toute la selection. On QUITTE le mode selection ensuite, mais sans
   * rien selectionner d'autre : les copies apparaissent dans la liste, pretes
   * a etre rangees, et laisser les originales cochees ferait douter de ce sur
   * quoi porterait le geste suivant.
   */
  const duplicateSelected = async (): Promise<void> => {
    for (const id of selected) await routineRepo.duplicate(id);
    leaveSelection();
    load();
  };

  /** Range toute la selection dans un dossier, ou l'en sort si `null`. */
  const moveSelected = async (folderId: string | null): Promise<void> => {
    for (const id of selected) {
      const routine = routines.find((r) => r.id === id);
      if (routine) await routineRepo.save({ ...routine, folderId });
    }
    leaveSelection();
    load();
  };

  /**
   * Pose un element a sa nouvelle place dans SA liste, puis fige toute la
   * liste.
   *
   * On reecrit le groupe entier et pas seulement l'element deplace : les
   * routines jamais rangees n'ont aucun rang, en numeroter une au milieu des
   * autres produirait un ordre incoherent des le premier geste.
   *
   * L'ecran change AVANT l'ecriture : a la fin du glisser, les cartes
   * reprennent leur place de rendu au meme instant, et attendre la base les
   * ferait revenir un battement a l'ancienne position.
   */
  const moveFolder = async (from: number, to: number): Promise<void> => {
    const next = moveItem(folders, from, to);
    setFolders(next);
    await folderRepo.reorder(next.map((f) => f.id));
  };

  const moveRoutine = async (group: Routine[], from: number, to: number): Promise<void> => {
    const next = moveItem(group, from, to);
    const ids = new Set(group.map((r) => r.id));
    // Les seances du groupe reprennent, dans le nouvel ordre, les places
    // qu'elles occupaient dans la liste complete ; les autres ne bougent pas.
    setRoutines((current) => {
      let k = 0;
      return current.map((r) => (ids.has(r.id) ? next[k++] ?? r : r));
    });
    await routineRepo.reorder(next.map((r) => r.id));
  };

  /** Liste de seances en mode « Déplacer » : cartes compactes a glisser. */
  const renderMovableGroup = (group: Routine[]) => (
    <SortableList
      items={group}
      onMove={(from, to) => void moveRoutine(group, from, to)}
      renderItem={(routine) => (
        <MoveCard
          title={routine.name}
          detail={`${routine.items.length} exercice${routine.items.length > 1 ? 's' : ''}`}
        />
      )}
    />
  );

  /** Rien a ranger tant qu'il n'y a pas au moins deux elements. */
  const canMove = folders.length > 1 || routines.length > 1;
  useEffect(() => {
    if (!canMove) setOrdering(false);
  }, [canMove]);

  const loose = routines.filter((r) => r.folderId === null || !folders.some((f) => f.id === r.folderId));

  const renderRoutine = (routine: Routine) => {
    const isSelected = selected.includes(routine.id);

    const infos = (
      <>
        <span className="block truncate font-display text-[16px] font-extrabold tracking-[-0.03em]">
          {routine.name}
        </span>
        {routine.description && (
          <span className="mt-0.5 block truncate text-[13px] text-ink-2">
            {routine.description}
          </span>
        )}
        <span className="mt-0.5 block text-[13px] text-ink-3">
          {routine.items.length} exercice{routine.items.length > 1 ? 's' : ''}
          {/* « fait hier » plutot que « dernière fois le 12/05 » : dans une
              liste, ce qu'on cherche est laquelle est la plus fraiche, et le
              relatif repond sans faire compter les jours depuis aujourd'hui.
              Au-dela d'une semaine il ne dit plus rien d'utile et la date
              reprend la main (cf. timeAgo). */}
          {routine.lastPerformedAt
            ? ` · fait ${
                timeAgo(routine.lastPerformedAt) ??
                `le ${new Date(routine.lastPerformedAt).toLocaleDateString('fr-FR')}`
              }`
            : ''}
        </span>
      </>
    );

    /**
     * En selection, la carte ENTIERE est le bouton, case a cocher comprise.
     * Elle etait posee a cote du bouton et non dedans : viser la case, geste
     * le plus naturel, ne faisait donc rien du tout.
     */
    if (selecting) {
      return (
        <li key={routine.id}>
          <button
            type="button"
            onClick={() => toggleSelected(routine.id)}
            aria-pressed={isSelected}
            className={cx(
              'pressable pressable-wide card flex w-full items-center gap-3 p-3 text-left',
              isSelected && 'border-accent bg-accent-soft/50',
            )}
          >
            <span
              className={cx(
                'flex h-6 w-6 shrink-0 items-center justify-center rounded-md border transition-colors duration-200',
                isSelected
                  ? 'border-accent bg-accent text-white'
                  : 'border-line-2 bg-transparent text-transparent',
              )}
            >
              <Check size={15} strokeWidth={3} />
            </span>
            <span className="min-w-0 flex-1">{infos}</span>
          </button>
        </li>
      );
    }

    return (
      <li key={routine.id}>
        <div className="card flex items-center gap-3 p-3 transition-colors duration-200">
          <button
            type="button"
            onClick={() => navigate(`/routines/${routine.id}`)}
            className="min-w-0 flex-1 text-left"
          >
            {infos}
          </button>
          <Button
            onClick={() =>
              activeWorkout ? setBusyOpen(true) : void startFromRoutine(routine)
            }
            className="px-4"
          >
            Lancer
          </Button>
          {/* Le menu de la carte, comme celui des dossiers. Dupliquer n'etait
              possible qu'en passant par le mode selection, enfoui dans le
              « … » du haut, ou en ouvrant la seance : personne ne le trouvait
              depuis la liste, la ou l'on regarde toutes ses seances. */}
          <button
            type="button"
            onClick={() => {
              setRoutineMenu(routine);
              setRoutineMenuOpen(true);
            }}
            aria-label={`Options de la séance ${routine.name}`}
            className="pressable -mr-1 flex h-9 w-8 shrink-0 items-center justify-center rounded-lg text-ink-3"
          >
            <MoreHorizontal size={18} strokeWidth={2.4} />
          </button>
        </div>
      </li>
    );
  };

  return (
    <div className={cx('pb-6', selecting && 'pb-32')}>
      <PageTitle
        sub={
          activeWorkout
            ? 'Ton entraînement continue en bas de l’écran. Consulte ou modifie ce que tu veux, puis reprends-le.'
            : undefined
        }
      >
        Séance
      </PageTitle>

      {/* Avec une seance repliee, l'action principale de cet ecran n'est plus
          d'en demarrer une : c'est de retourner a celle qui tourne. « Démarrer
          une séance vide » disparait plutot que de rester en trompe-l'oeil,
          puisqu'il ne pourrait de toute facon qu'ouvrir un refus. */}
      <div className="px-4 pt-3">
        {activeWorkout ? (
          <>
            <Button
              full
              onClick={() => setMinimized(false)}
              className="min-h-[52px] text-[16px]"
            >
              Reprendre la séance en cours
            </Button>
            <p className="mt-2 truncate px-1 text-[13px] text-ink-3">{activeWorkout.name}</p>
          </>
        ) : (
          <Button full onClick={() => void startEmpty()} className="min-h-[52px] text-[16px]">
            Démarrer une séance vide
          </Button>
        )}
      </div>

      <div className="mt-8 px-4">
        {/* Une seule action mise en avant, le reste dans un menu.
            Trois boutons de meme poids se disputaient une ligne qu'ils ne
            tenaient pas : a 320 px, la place manquait pour trois libelles, et
            aucun des trois arrangements essayes n'etait ni lisible ni beau.
            Ils n'ont de toute facon pas la meme importance. Creer une seance
            se fait souvent, ranger un dossier et trier a plusieurs se font une
            fois de temps en temps. */}
        <div className="mb-3">
          {ordering ? (
            <MoveBar
              hint={
                folders.length > 1
                  ? 'Maintiens une séance, ou le titre d’un dossier, puis fais-le glisser à sa place.'
                  : 'Maintiens une séance, puis fais-la glisser à sa place.'
              }
              onDone={() => setOrdering(false)}
            />
          ) : selecting ? (
            <div className="flex min-h-[44px] items-center gap-x-1">
              <span className="min-w-0 flex-1 truncate text-[13px] font-semibold text-ink-2">
                {selected.length === 0
                  ? 'Touche les séances à traiter'
                  : `${selected.length} sélectionnée${selected.length > 1 ? 's' : ''}`}
              </span>
              <Button variant="accent" className="px-2" onClick={leaveSelection}>
                Terminé
              </Button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <h2 className="min-w-0 flex-1 truncate font-display text-[19px] font-extrabold tracking-[-0.03em]">
                Mes séances
              </h2>
              {/* Teinte et non plein : le bouton plein de cet ecran, c'est
                  « Démarrer une séance vide ». Trois pavés bleus empilés se
                  disputaient l'oeil sans qu'aucun ne dise plus lequel compte. */}
              <Button
                variant="tinted"
                className="h-9 min-h-0 shrink-0 gap-1 px-3.5 text-[14px]"
                onClick={() => navigate('/routines/nouvelle')}
              >
                <Plus size={16} strokeWidth={2.6} />
                Créer
              </Button>
              <button
                type="button"
                onClick={() => setListMenu(true)}
                aria-label="Autres actions sur mes séances"
                className="pressable flex h-9 w-9 shrink-0 items-center justify-center rounded-pill bg-alt text-ink-2 active:bg-line-2"
              >
                <MoreHorizontal size={18} strokeWidth={2.4} />
              </button>
            </div>
          )}
        </div>

        {routines.length === 0 && folders.length === 0 ? (
          <EmptyState
            title="Aucune séance enregistrée"
            action={
              <Button variant="tinted" onClick={() => setImportOpen(true)}>
                Importer un programme reçu
              </Button>
            }
          >
            Une séance enregistrée, c’est ton modèle : tu la construis une fois, et tu la
            relances en un tap sans avoir à retrouver tes exercices.
          </EmptyState>
        ) : (
          <div className="space-y-5">
            {folders.map((folder, folderIndex) => {
              const inside = routines.filter((r) => r.folderId === folder.id);
              const isCollapsed = collapsed.includes(folder.id);

              const sortable = ordering ? folderSort.bind(folderIndex) : null;
              const lifted = folderSort.dragging === folderIndex;

              return (
                <section
                  key={folder.id}
                  ref={sortable?.ref}
                  style={sortable?.style}
                  className={cx(ordering && 'rounded-card bg-surface', lifted && 'lifted')}
                >
                  <div
                    onPointerDown={sortable?.onPointerDown}
                    className={cx(
                      'mb-2 flex items-center gap-1',
                      ordering && 'card px-2 py-1',
                      ordering && !lifted && 'jiggle',
                    )}
                    style={ordering ? jiggleStyle(folderIndex) : undefined}
                  >
                    <button
                      type="button"
                      onClick={() => toggleFolder(folder.id)}
                      aria-expanded={!isCollapsed}
                      className="pressable flex min-h-[40px] min-w-0 flex-1 items-center gap-1.5 text-left"
                    >
                      <ChevronRight
                        size={17}
                        strokeWidth={2.6}
                        className={cx(
                          'shrink-0 text-ink-3 transition-transform duration-200 ease-ease',
                          !isCollapsed && 'rotate-90',
                        )}
                      />
                      <span className="truncate font-display text-[15px] font-extrabold tracking-[-0.02em]">
                        {folder.name}
                      </span>
                      <span className="num shrink-0 text-[13px] text-ink-3">{inside.length}</span>
                    </button>

                    {ordering ? (
                      folders.length > 1 && (
                        <GripVertical
                          size={22}
                          strokeWidth={2.2}
                          aria-hidden
                          className="mr-1 shrink-0 text-ink-3"
                        />
                      )
                    ) : (
                      <button
                        type="button"
                        onClick={() => setFolderSheet(folder)}
                        aria-label={`Options du dossier ${folder.name}`}
                        className="pressable flex h-9 w-9 items-center justify-center rounded-lg text-ink-3"
                      >
                        <MoreHorizontal size={18} strokeWidth={2.4} />
                      </button>
                    )}
                  </div>

                  {!isCollapsed &&
                    (inside.length === 0 ? (
                      <p className="px-1 pb-1 text-[13px] text-ink-3">
                        Dossier vide. Range une séance ici depuis sa page de modification.
                      </p>
                    ) : ordering ? (
                      renderMovableGroup(inside)
                    ) : (
                      <ul className="stagger space-y-2">{inside.map(renderRoutine)}</ul>
                    ))}
                </section>
              );
            })}

            {loose.length > 0 && (
              <section>
                {folders.length > 0 && (
                  <p className="mb-2 px-1 font-display text-[13px] font-bold uppercase tracking-[1.5px] text-ink-3">
                    Hors dossier
                  </p>
                )}
                {ordering ? (
                  renderMovableGroup(loose)
                ) : (
                  <ul className="stagger space-y-2">{loose.map(renderRoutine)}</ul>
                )}
              </section>
            )}
          </div>
        )}

        {(routines.length > 0 || folders.length > 0) && !ordering && (
          <Button variant="tinted" full className="mt-4" onClick={() => setImportOpen(true)}>
            Importer un programme reçu
          </Button>
        )}
      </div>

      {/* Barre d'actions de la selection, collee au-dessus des onglets. Elle
          n'apparait qu'avec une selection non vide : des boutons inertes
          laisseraient croire a un blocage. */}
      {selecting && selected.length > 0 && (
        <div
          className="fixed inset-x-0 z-30 border-t border-line bg-canvas/95 px-4 py-3 backdrop-blur"
          style={{ bottom: 'calc(env(safe-area-inset-bottom) + 56px)' }}
        >
          {/* Icone AU-DESSUS du libelle, et non a cote.
              A trois actions, la disposition en ligne ne tenait plus : trois
              libelles de 15 px plus leurs icones et leurs marges depassaient
              la largeur de l'ecran, et « Supprimer » se retrouvait coupe. Une
              colonne par action rend a chacune toute la largeur de sa case, et
              donne au passage une cible plus haute donc plus facile a viser. */}
          <div className="flex gap-2">
            <BulkAction
              icon={<Share size={18} strokeWidth={2.2} />}
              label="Partager"
              onClick={() => setSharing(routines.filter((r) => selected.includes(r.id)))}
            />
            {/* Dupliquer AVANT deplacer, dans l'ordre ou l'on s'en sert : on
                duplique pour ranger la copie ailleurs. */}
            <BulkAction
              icon={<Copy size={18} strokeWidth={2.2} />}
              label="Dupliquer"
              onClick={() => void duplicateSelected()}
            />
            <BulkAction
              icon={<FolderInput size={18} strokeWidth={2.2} />}
              label="Déplacer"
              onClick={() => setBulkAction('deplacer')}
            />
            <BulkAction
              icon={<Trash2 size={18} strokeWidth={2.2} />}
              label="Supprimer"
              tone="danger"
              onClick={() => setBulkAction('supprimer')}
            />
          </div>
        </div>
      )}

      {/* Choix du dossier de destination. « Hors dossier » est propose au meme
          rang que les autres : sortir des seances d'un dossier est un
          rangement comme un autre, pas une annulation. */}
      <Sheet
        open={bulkAction === 'deplacer'}
        onClose={() => setBulkAction(null)}
        title="Déplacer vers"
      >
        <div className="space-y-2 pb-2">
          <Button variant="secondary" full onClick={() => void moveSelected(null)}>
            Hors dossier
          </Button>
          {folders.map((folder) => (
            <Button
              key={folder.id}
              variant="secondary"
              full
              onClick={() => void moveSelected(folder.id)}
            >
              {folder.name}
            </Button>
          ))}
          {folders.length === 0 && (
            <p className="text-[14px] leading-relaxed text-ink-2">
              Tu n’as pas encore de dossier. Crée-en un depuis le menu « … », en haut de tes
              séances.
            </p>
          )}
        </div>
      </Sheet>

      <Sheet
        open={bulkAction === 'supprimer'}
        onClose={() => setBulkAction(null)}
        title="Supprimer les séances"
      >
        <div className="space-y-2 pb-2">
          <p className="text-[15px] leading-relaxed text-ink-2">
            {selected.length} séance{selected.length > 1 ? 's' : ''} enregistrée
            {selected.length > 1 ? 's' : ''} {selected.length > 1 ? 'seront' : 'sera'} supprimée
            {selected.length > 1 ? 's' : ''}.
          </p>
          <p className="text-[14px] leading-relaxed text-ink-2">
            Les séances déjà réalisées avec {selected.length > 1 ? 'elles' : 'elle'} restent dans
            ton historique : c’est le modèle qui disparaît, pas ce que tu as soulevé.
          </p>
          <Button variant="danger" full onClick={() => void deleteSelected()}>
            Oui, supprimer {selected.length} séance{selected.length > 1 ? 's' : ''}
          </Button>
          <Button variant="secondary" full onClick={() => setBulkAction(null)}>
            Annuler
          </Button>
        </div>
      </Sheet>

      {/* Titre = l'OBJET du menu, pas une action. « Organiser » ne couvrait
          plus « Partager des séances » des qu'on l'a ajoute ; un verbe vieillit
          a chaque nouvelle entree, le nom de la section, lui, reste juste. Il
          reprend aussi le titre a cote duquel on a touche les trois points. */}
      <Sheet open={listMenu} onClose={() => setListMenu(false)} title="Mes séances">
        <ul className="space-y-2 pb-2">
          <li>
            <MenuRow
              icon={<FolderPlus size={19} strokeWidth={2.3} />}
              label="Nouveau dossier"
              hint="Pour ranger tes séances par cycle ou par jour."
              onClick={() => {
                setListMenu(false);
                setFolderSheet('nouveau');
              }}
            />
          </li>
          {routines.length > 0 && (
            <li>
              <MenuRow
                icon={<ListChecks size={19} strokeWidth={2.3} />}
                label="Sélectionner des séances"
                hint="Pour en dupliquer, déplacer ou supprimer plusieurs d’un coup."
                onClick={() => {
                  setListMenu(false);
                  setSelecting(true);
                }}
              />
            </li>
          )}
          {routines.length > 0 && (
            <li>
              <MenuRow
                icon={<Share size={19} strokeWidth={2.3} />}
                label="Partager des séances"
                hint="Envoie-les à un ami : il les importe dans son GymTrack."
                onClick={() => {
                  setListMenu(false);
                  setSelecting(true);
                }}
              />
            </li>
          )}
          {canMove && (
            <li>
              <MenuRow
                icon={<ArrowUpDown size={19} strokeWidth={2.3} />}
                label="Déplacer"
                hint="Pour ranger tes dossiers, et tes séances dans chaque dossier."
                onClick={() => {
                  setListMenu(false);
                  setOrdering(true);
                }}
              />
            </li>
          )}
        </ul>
      </Sheet>

      <Sheet
        open={routineMenuOpen}
        onClose={() => setRoutineMenuOpen(false)}
        title={routineMenu?.name ?? ''}
      >
        {routineMenu && (
          <ul className="space-y-2 pb-2">
            <li>
              {/* La copie s'ouvre dans son editeur, comme depuis la page de la
                  seance : c'est la qu'on lui donne son nom et son dossier. */}
              <MenuRow
                icon={<Copy size={19} strokeWidth={2.3} />}
                label="Dupliquer"
                hint="Une copie à renommer ou à ranger ailleurs."
                onClick={() => {
                  const source = routineMenu;
                  setRoutineMenuOpen(false);
                  void routineRepo.duplicate(source.id).then((copy) => {
                    if (copy) navigate(`/routines/${copy.id}/modifier`);
                  });
                }}
              />
            </li>
            <li>
              <MenuRow
                icon={<Pencil size={19} strokeWidth={2.3} />}
                label="Modifier"
                hint="Exercices, séries, nom et dossier."
                onClick={() => {
                  const source = routineMenu;
                  setRoutineMenuOpen(false);
                  navigate(`/routines/${source.id}/modifier`);
                }}
              />
            </li>
            {canMove && (
              <li>
                <MenuRow
                  icon={<ArrowUpDown size={19} strokeWidth={2.3} />}
                  label="Déplacer"
                  hint="Change sa place dans la liste, au doigt."
                  onClick={() => {
                    setRoutineMenuOpen(false);
                    setOrdering(true);
                  }}
                />
              </li>
            )}
            <li>
              <MenuRow
                icon={<Share size={19} strokeWidth={2.3} />}
                label="Partager"
                hint="Envoie-la à un ami : il l’importe dans son GymTrack."
                onClick={() => {
                  const source = routineMenu;
                  setRoutineMenuOpen(false);
                  setSharing([source]);
                }}
              />
            </li>
            {/* `key` sur la seance : rouvrir le menu, sur elle ou sur une
                autre, repart d'un bouton desarme. */}
            <li key={routineMenu.id} className="pt-2">
              <ConfirmDeleteButton
                label="Supprimer la séance"
                onConfirm={() => {
                  const source = routineMenu;
                  setRoutineMenuOpen(false);
                  void routineRepo.remove(source.id).then(load);
                }}
              />
              <p className="mt-1.5 text-[13px] leading-relaxed text-ink-3">
                Les séances déjà réalisées avec elle restent dans ton historique.
              </p>
            </li>
          </ul>
        )}
      </Sheet>

      <SessionBusySheet open={busyOpen} onClose={() => setBusyOpen(false)} />

      <ImportProgramSheet open={importOpen} onClose={() => setImportOpen(false)} onImported={load} />

      <ShareProgramSheet
        routines={sharing}
        onClose={() => setSharing([])}
        onShared={leaveSelection}
      />

      <FolderSheet
        target={folderSheet}
        routineCount={
          folderSheet && folderSheet !== 'nouveau'
            ? routines.filter((r) => r.folderId === folderSheet.id).length
            : 0
        }
        onClose={() => setFolderSheet(null)}
        onChanged={load}
      />
    </div>
  );
}

/**
 * Action de la barre de selection : une icone, un libelle dessous.
 *
 * Ecrite ici plutot qu'avec la primitive `Button` a laquelle on passerait des
 * classes : entre deux utilitaires de meme propriete, c'est l'ordre dans la
 * feuille de style GENEREE qui tranche, pas l'ordre des classes sur
 * l'element. Un `px-2` ajoute au `px-5` de la primitive ne l'aurait donc pas
 * remplace de facon fiable, exactement comme le rappelle le commentaire des
 * variantes de couleur.
 */
function BulkAction({
  icon,
  label,
  tone = 'neutral',
  onClick,
}: {
  icon: ReactNode;
  label: string;
  tone?: 'neutral' | 'danger';
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cx(
        'pressable flex min-h-[54px] flex-1 flex-col items-center justify-center gap-1 rounded-xl px-1',
        'font-display text-[12px] font-bold leading-none',
        tone === 'danger'
          ? 'bg-red-50 dark:bg-red-500/15 text-red-600 dark:text-red-400 active:bg-red-100 dark:active:bg-red-500/25'
          : 'border-[1.5px] border-ink/15 bg-surface text-ink active:bg-alt',
      )}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}

/** Ligne d'un menu : une icone, ce que fait l'action, et pourquoi. */
function MenuRow({
  icon,
  label,
  hint,
  onClick,
}: {
  icon: ReactNode;
  label: string;
  hint: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="pressable pressable-wide flex w-full items-center gap-3 rounded-xl border border-line px-3 py-3 text-left active:bg-alt"
    >
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent">
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold">{label}</span>
        <span className="block text-[12px] leading-snug text-ink-2">{hint}</span>
      </span>
      <ChevronRight size={17} className="shrink-0 text-ink-3" />
    </button>
  );
}

/** Creation, renommage et suppression d'un dossier. */
function FolderSheet({
  target,
  routineCount,
  onClose,
  onChanged,
}: {
  target: RoutineFolder | 'nouveau' | null;
  /** Seances rangees dans le dossier : ce que la duplication va copier. */
  routineCount: number;
  onClose: () => void;
  onChanged: () => void;
}) {
  const isNew = target === 'nouveau';
  const folder = target !== null && target !== 'nouveau' ? target : null;
  const [name, setName] = useState('');
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    setName(folder?.name ?? '');
    setConfirming(false);
  }, [folder]);

  if (target === null) return null;

  const submit = async (): Promise<void> => {
    if (isNew) await folderRepo.create(name);
    else if (folder) await folderRepo.save({ ...folder, name: name.trim() || folder.name });
    onChanged();
    onClose();
  };

  return (
    <Sheet open onClose={onClose} title={isNew ? 'Nouveau dossier' : 'Modifier le dossier'}>
      <div className="space-y-4 pb-2">
        <input
          value={name}
          onChange={(e) => setName(e.currentTarget.value)}
          placeholder="Bloc 1, Prise de masse, Hiver…"
          aria-label="Nom du dossier"
          /* Focus automatique SEULEMENT a la creation : la feuille s'ouvre
             alors pour taper un nom, le clavier est attendu. Sur les options
             d'un dossier existant, on vient le plus souvent le ranger ou le
             supprimer : un clavier qui surgit masque la moitie de l'ecran et
             oblige a le refermer avant d'atteindre les boutons. */
          autoFocus={isNew}
          className="w-full rounded-xl bg-alt px-4 py-3 text-[16px] focus:bg-accent-soft focus:outline-none"
        />

        <Button full disabled={isNew && name.trim() === ''} onClick={() => void submit()}>
          {isNew ? 'Créer le dossier' : 'Enregistrer'}
        </Button>

        {/* Dupliquer entre Enregistrer et Supprimer : action sans danger, elle
            n'a pas a voisiner avec le bouton rouge plus que necessaire. Le
            nombre de seances est dit avant le geste, pour qu'on sache ce qui
            va apparaitre. */}
        {folder && !confirming && (
          <div>
            <Button
              variant="secondary"
              full
              onClick={() => {
                void folderRepo.duplicate(folder.id).then(() => {
                  onChanged();
                  onClose();
                });
              }}
            >
              <Copy size={16} strokeWidth={2.2} />
              Dupliquer le dossier
            </Button>
            <p className="mt-1.5 text-[13px] leading-relaxed text-ink-3">
              {routineCount === 0
                ? 'Le dossier est vide : seul le dossier sera copié.'
                : `Copie le dossier et ${
                    routineCount > 1 ? `ses ${routineCount} séances` : 'sa séance'
                  }, juste en dessous.`}
            </p>
          </div>
        )}

        {folder && (
          /* Suppression en DEUX temps. Le bouton rouge etait a un pouce du
             champ de renommage : un tap malheureux effacait le dossier sans
             qu'on puisse revenir en arriere. */
          <>
            {confirming ? (
              <div className="space-y-2">
                <p className="text-[15px] leading-relaxed text-ink-2">
                  Supprimer le dossier <strong className="font-semibold text-ink">{folder.name}</strong> ?
                </p>
                <p className="text-[14px] leading-relaxed text-ink-2">
                  Les séances rangées dedans ne sont PAS supprimées : elles ressortent simplement
                  du dossier et se retrouvent à la racine.
                </p>
                <Button
                  variant="danger"
                  full
                  onClick={() => {
                    void folderRepo.remove(folder.id).then(() => {
                      setConfirming(false);
                      onChanged();
                      onClose();
                    });
                  }}
                >
                  Oui, supprimer le dossier
                </Button>
                <Button variant="secondary" full onClick={() => setConfirming(false)}>
                  Annuler
                </Button>
              </div>
            ) : (
              <>
                <Button variant="danger" full onClick={() => setConfirming(true)}>
                  Supprimer le dossier
                </Button>
                <p className="text-[13px] leading-relaxed text-ink-3">
                  Les séances rangées dedans ne sont pas supprimées : elles ressortent simplement
                  du dossier.
                </p>
              </>
            )}
          </>
        )}
      </div>
    </Sheet>
  );
}

/* -------------------------------------------------------------------------- */
/* Seance en cours                                                             */
/* -------------------------------------------------------------------------- */

function LiveWorkout({
  workout,
  onFinished,
}: {
  workout: Workout;
  onFinished: (workout: Workout | null) => void;
}) {
  const store = useWorkoutStore();
  const exerciseRevision = useExerciseRevision();
  const [exercises, setExercises] = useState<Map<string, Exercise>>(new Map());
  const [previous, setPrevious] = useState<Map<string, WorkoutSet[]>>(new Map());
  const [settings, setSettings] = useState<Settings | null>(null);
  const [elapsed, setElapsed] = useState(0);

  const [pickerOpen, setPickerOpen] = useState(false);
  const [plateOpen, setPlateOpen] = useState(false);
  const [menuEntryId, setMenuEntryId] = useState<string | null>(null);
  /** Mode « Déplacer » : les blocs laissent place a une liste a glisser. */
  const [moving, setMoving] = useState(false);
  const scrollTopRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (workout.entries.length < 2) setMoving(false);
  }, [workout.entries.length]);
  /** Ouvre le mode « Déplacer » et remonte a la liste, qui s'affiche en haut. */
  const startMoving = (): void => {
    setMoving(true);
    requestAnimationFrame(() =>
      scrollTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
    );
  };
  // Fiche du mouvement, ouverte en tapant son nom dans la seance.
  const [detailed, setDetailed] = useState<Exercise | null>(null);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [prMessage, setPrMessage] = useState<string | null>(null);
  // Serie dont on est en train de choisir le type.
  const [typeTarget, setTypeTarget] = useState<{ entryId: string; setId: string } | null>(null);

  // Le ref existait deja mais ne servait a rien : le champ restait haut d'une
  // ligne, et une description un peu longue ne se lisait que par sa fin.
  const descriptionRef = useRef<HTMLTextAreaElement | null>(null);
  useAutoGrow(descriptionRef, workout.notes);

  useEffect(() => {
    void settingsRepo.get().then(setSettings);
  }, []);

  // Chrono global : derive de startedAt, jamais decremente, pour rester juste
  // apres une mise en veille de l'ecran. Une seance reprise repart de la
  // duree deja faite (cf. sessionClockStart).
  const clockStart = sessionClockStart(workout, store.resumed);
  useEffect(() => {
    const tick = (): void => setElapsed(Math.floor((Date.now() - clockStart) / 1000));
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [clockStart]);

  const exerciseIds = workout.entries.map((e) => e.exerciseId).join(',');

  /**
   * Fiches des mouvements, relues a chaque revision de la bibliotheque.
   *
   * C'est ce qui fait vivre le bandeau de note pendant la seance : on ouvre la
   * fiche d'un exercice depuis son nom, on y corrige le reglage de la machine,
   * on referme, et le bloc l'affiche. Sans cette dependance, la carte gardait
   * le texte charge au lancement de la seance jusqu'a ce qu'on en sorte.
   */
  useEffect(() => {
    void (async () => {
      const ids = [...new Set(exerciseIds.split(',').filter(Boolean))];
      const loaded = await Promise.all(ids.map((id) => exerciseRepo.get(id)));
      setExercises(new Map(loaded.filter((e): e is Exercise => !!e).map((e) => [e.id, e])));
    })();
  }, [exerciseIds, exerciseRevision]);

  /**
   * Derniere prestation sur chaque mouvement, pour la colonne « Precedent ».
   *
   * Effet SEPARE du precedent, et sans la revision en dependance : il parcourt
   * tout l'historique pour chaque exercice, et rien de ce qu'on ecrit sur une
   * fiche ne peut changer ce qui a ete souleve la fois d'avant.
   */
  useEffect(() => {
    void (async () => {
      const ids = [...new Set(exerciseIds.split(',').filter(Boolean))];
      const previousMap = new Map<string, WorkoutSet[]>();
      for (const id of ids) {
        const last = await workoutRepo.lastEntryFor(id);
        const entry = last?.workout.entries[last.entryIndex];
        if (entry) previousMap.set(id, loggedSets(entry));
      }
      setPrevious(previousMap);
    })();
  }, [exerciseIds]);

  const handleToggleDone = useCallback(
    async (entryId: string, setId: string) => {
      const flash = await store.toggleSetDone(entryId, setId);
      if (flash) {
        prFeedback();
        const both = flash.kinds.includes('e1rm') && flash.kinds.includes('charge');
        setPrMessage(
          flash.month
            ? both
              ? 'Records du mois battus : force et charge.'
              : flash.kinds.includes('e1rm')
                ? 'Record de force du mois battu.'
                : 'Record de charge du mois battu.'
            : both
              ? 'Record de force et de charge battus.'
              : flash.kinds.includes('e1rm')
                ? 'Record de force battu.'
                : 'Record de charge battu.',
        );
        window.setTimeout(() => setPrMessage(null), 4000);
      } else {
        tapFeedback();
      }
    },
    [store],
  );

  const volume = useMemo(() => workoutVolume(workout), [workout]);
  const doneSets = useMemo(
    () => workout.entries.reduce((n, e) => n + entryWorkingSetCount(e), 0),
    [workout],
  );

  /**
   * Resume de la seance pour le mode « Déplacer ».
   *
   * Le detail annonce les series FAITES sur le total : c'est ce qui dit si un
   * exercice est deja entame, donc s'il a encore un sens de le repousser plus
   * loin dans la seance.
   */
  const moveItems = useMemo<MoveItem[]>(() => {
    const runs = supersetRuns(workout.entries);
    const letters = supersetLetters(runs);
    return runs.flatMap((run, runIndex) =>
      run.map((entry, positionInRun) => {
        // Paliers d'une degressive comptes pour un, des deux cotes du « / ».
        const total = setGroups(entry.sets.filter((s) => s.type !== 'echauffement')).length;
        const done = entryWorkingSetCount(entry);
        const letter = run.length > 1 ? letters[runIndex] ?? null : null;
        return {
          id: entry.id,
          name: exercises.get(entry.exerciseId)?.name ?? 'Exercice supprimé',
          detail: `${done} / ${total} série${total > 1 ? 's' : ''} faite${done > 1 ? 's' : ''}`,
          supersetTag: letter ? `${letter}${positionInRun + 1}` : null,
        };
      }),
    );
  }, [workout.entries, exercises]);

  const showRpe = settings?.rpeEnabled ?? true;
  const effortScale = settings?.effortScale ?? 'rpe';

  return (
    <div className="flex h-full flex-col">
      {/* Barre haute : chrono a gauche, Terminer a droite. */}
      <header className="sticky top-0 z-20 flex items-center justify-between gap-2 border-b border-line bg-canvas/95 px-3 py-2 backdrop-blur">
        {/* Replier. En premiere position, la ou iOS place le retour : c'est le
            geste « je sors d'ici sans rien fermer », et il doit se distinguer
            du « Terminer » vert a l'autre bout de la barre, qui lui clot
            l'entrainement. La seance redescend en barre au-dessus des onglets,
            d'ou le chevron vers le bas. */}
        <button
          type="button"
          onClick={() => store.setMinimized(true)}
          aria-label="Réduire la séance"
          className="pressable flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-alt text-ink-2 active:bg-line-2"
        >
          <ChevronDown size={22} strokeWidth={2.4} />
        </button>

        <button
          type="button"
          onClick={() => setPlateOpen(true)}
          aria-label="Calculateur de disques"
          className="pressable flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-alt text-ink-2 active:bg-line-2"
        >
          {/* Disque vu de face, avec son trou central : c'est litteralement ce
              que l'athlete va charger sur la barre. Un chrono, herite de la
              capture Strong ou ce bouton servait au repos, ne disait rien de
              la fonction. */}
          <Disc size={21} strokeWidth={2.1} />
        </button>

        <div className="min-w-0 flex-1 text-center">
          <p className="num font-display text-[15px] font-black tabular-nums">
            {formatElapsed(elapsed)}
          </p>
          <p className="text-[11px] text-ink-3">
            {doneSets} série{doneSets > 1 ? 's' : ''}
            {volume > 0 ? ` · ${Math.round(volume)} kg` : ''}
          </p>
        </div>

        <Button
          variant="success"
          onClick={() => void store.finish().then(onFinished)}
          className="shrink-0 px-4"
        >
          Terminer
        </Button>
      </header>

      {/* PAS de `scroll-area` ici : c'est le <main> du shell qui defile. Ce
          bloc n'a pas de hauteur bornee, il n'a donc jamais rien a faire
          defiler, mais en `overflow-y: auto` il restait un conteneur de
          defilement, et son `overscroll-behavior: contain` empechait Chrome
          Android de passer le geste au <main> : sur un Pixel, la seance
          etait figee sur son haut. Safari, lui, laissait passer. */}
      <div className="flex-1 pb-8">
        {/* Titre + duree + description, comme dans la capture. */}
        <div className="px-4 pb-2 pt-4">
          <input
            value={workout.name}
            onChange={(e) => void store.setName(e.currentTarget.value)}
            aria-label="Nom de la séance"
            className="w-full bg-transparent font-display text-[27px] font-black leading-tight tracking-[-1px] focus:outline-none"
          />
          <textarea
            ref={descriptionRef}
            value={workout.notes}
            onChange={(e) => void store.setDescription(e.currentTarget.value)}
            rows={1}
            placeholder="Description"
            aria-label="Description de la séance"
            className="mt-1 w-full resize-none overflow-hidden bg-transparent text-[15px] text-ink-2 placeholder:text-ink-3 focus:outline-none"
          />
        </div>

        {prMessage && (
          <div className="px-4 pb-2">
            <Banner tone="pr">{prMessage}</Banner>
          </div>
        )}

        <div ref={scrollTopRef} className="scroll-mt-16" />
        {workout.entries.length === 0 ? (
          <EmptyState title="Séance vide">
            Ajoute ton premier exercice pour commencer à enregistrer tes séries.
          </EmptyState>
        ) : moving ? (
          <ExerciseMoveList
            items={moveItems}
            onMove={(from, to) => void store.moveEntry(from, to)}
            onDone={() => setMoving(false)}
          />
        ) : (
          /**
           * PAS de `divide-y` ici, et c'est un piege reellement vecu : la
           * classe de couleur generee par Tailwind
           * (`.divide-line > :not([hidden]) ~ :not([hidden])`) impose une
           * `border-color` sur TOUTES les bordures de chaque enfant sauf le
           * premier, avec une specificite superieure a `border-accent`. Le
           * filet du superset virait donc au gris sur tous les blocs sauf le
           * premier. Chaque unite trace elle-meme son trait de separation.
           */
          <div>
            {(() => {
              const runs = supersetRuns(workout.entries);
              const letters = supersetLetters(runs);
              return runs.map((run, runIndex) => {
              const first = run[0];
              if (!first) return null;
              const isSuperset = run.length > 1;
              const letter = letters[runIndex];

              const blocks = run.map((entry, positionInRun) => {
                const index = workout.entries.indexOf(entry);
                return (
                  <ExerciseBlock
                    key={entry.id}
                    entry={entry}
                    exercise={exercises.get(entry.exerciseId)}
                    previousSets={previous.get(entry.exerciseId) ?? []}
                    showRpe={showRpe}
                    effortScale={effortScale}
                    // Rang dans le superset : « A1 », « A2 »… la notation des
                    // programmes ecrits. Rien pour un exercice seul.
                    supersetTag={letter ? `${letter}${positionInRun + 1}` : null}
                    linkedToPrevious={isSuperset && entry !== first}
                    canLink={index > 0}
                    onOpenDetail={() => setDetailed(exercises.get(entry.exerciseId) ?? null)}
                    onOpenMenu={() => setMenuEntryId(entry.id)}
                    onToggleSuperset={() => void store.toggleSuperset(entry.id)}
                    onAddSet={() => void store.addSet(entry.id)}
                    onChangeSet={(setId, patch) => void store.updateSet(entry.id, setId, patch)}
                    onOpenSetMenu={(setId) => setTypeTarget({ entryId: entry.id, setId })}
                    onToggleSetDone={(setId) => void handleToggleDone(entry.id, setId)}
                    onChangeNotes={(notes) => void store.setEntryNotes(entry.id, notes)}
                  />
                );
              });

              /**
               * L'enveloppe est partagee avec l'editeur de routine, la fiche
               * d'une routine et l'historique : un superset doit se lire
               * pareil partout, sinon le repere se reapprend a chaque ecran.
               */
              return (
                <SupersetGroup
                  key={first.id}
                  letter={isSuperset ? letter ?? null : null}
                  count={run.length}
                >
                  {blocks}
                </SupersetGroup>
              );
              });
            })()}
          </div>
        )}

        <div className="space-y-2 px-4 pt-5">
          <Button variant="tinted" full onClick={() => setPickerOpen(true)}>
            Ajouter des exercices
          </Button>
          {/* A partir de deux exercices seulement : proposer de reordonner une
              liste d'un seul element serait une porte qui ne mene nulle part.
              Le bouton est en bas, la liste a glisser s'ouvre en haut : on y
              remonte, sinon le geste semblerait n'avoir rien fait. */}
          {workout.entries.length > 1 && !moving && (
            <Button variant="secondary" full onClick={startMoving}>
              <ArrowUpDown size={17} strokeWidth={2.2} />
              Déplacer les exercices
            </Button>
          )}
          <Button variant="danger" full onClick={() => setCancelOpen(true)}>
            {store.resumed ? 'Annuler la reprise' : 'Annuler la séance'}
          </Button>
        </div>
      </div>


      <ExercisePicker
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onConfirm={(ids) => void store.addExercises(ids)}
      />

      {settings && (
        <PlateCalculator
          open={plateOpen}
          onClose={() => setPlateOpen(false)}
          initialWeightKg={0}
          barWeightsKg={settings.barWeightsKg}
          availablePlatesKg={settings.availablePlatesKg}
        />
      )}

      <ExerciseMenu
        entryId={menuEntryId}
        workout={workout}
        exercises={exercises}
        onClose={() => setMenuEntryId(null)}
        onMove={startMoving}
      />

      <ExerciseDetailSheet
        exercise={detailed}
        onClose={() => setDetailed(null)}
        onChanged={(updated) => {
          setDetailed(updated);
          setExercises((prev) => new Map(prev).set(updated.id, updated));
        }}
      />

      <Sheet
        open={cancelOpen}
        onClose={() => setCancelOpen(false)}
        title={store.resumed ? 'Annuler la reprise' : 'Annuler la séance'}
      >
        <p className="pb-4 text-[15px] leading-relaxed text-ink-2">
          {store.resumed
            ? 'La séance retourne dans ton historique telle qu’elle était avant la reprise. Ce que tu as ajouté ou modifié depuis sera perdu.'
            : 'Tout ce que tu as enregistré depuis le début de cette séance sera perdu, y compris les séries déjà validées. Cette action est définitive.'}
        </p>
        <div className="space-y-2 pb-2">
          <Button
            variant="danger"
            full
            onClick={() => {
              void store.cancel();
              setCancelOpen(false);
            }}
          >
            {store.resumed ? 'Oui, annuler la reprise' : 'Oui, annuler la séance'}
          </Button>
          <Button variant="secondary" full onClick={() => setCancelOpen(false)}>
            Continuer la séance
          </Button>
        </div>
      </Sheet>

      {typeTarget && (() => {
        const entry = workout.entries.find((e) => e.id === typeTarget.entryId);
        const index = entry?.sets.findIndex((s) => s.id === typeTarget.setId) ?? -1;
        const target = index >= 0 ? entry?.sets[index] : undefined;
        if (!target) return null;
        return (
          <SetMenu
            current={target.type}
            toFailure={isToFailure(target)}
            dropStart={target.dropStart === true}
            // La question ne se pose que si la serie du dessus est elle aussi
            // une degressive : ailleurs, rien ne peut se rattacher.
            canDetach={target.type === 'drop' && entry?.sets[index - 1]?.type === 'drop'}
            setNumber={index + 1}
            onSelect={(type) => void store.setSetType(typeTarget.entryId, typeTarget.setId, type)}
            onToggleFailure={() => {
              /**
               * Retirer l'echec sur une serie du TYPE historique 'echec' la
               * ramene a une serie normale : le type portait a lui seul
               * l'information, la vider ne peut pas laisser le type en place.
               */
              const next = !isToFailure(target);
              if (!next && target.type === 'echec') {
                void store.setSetType(typeTarget.entryId, typeTarget.setId, 'normale');
              }
              void store.updateSet(typeTarget.entryId, typeTarget.setId, {
                toFailure: next,
                // Un echec dit qu'il ne restait plus rien : RIR 0, soit RPE 10.
                // Seulement si le champ est vide, jamais par-dessus une note
                // deja saisie. L'inverse ne vaut pas : un RIR 0 n'est pas un
                // echec, aucune repetition n'y a ete manquee.
                ...(next && target.rpe === null ? { rpe: 10 } : {}),
              });
            }}
            onToggleDropStart={() =>
              void store.updateSet(typeTarget.entryId, typeTarget.setId, {
                dropStart: target.dropStart !== true,
              })
            }
            onClose={() => setTypeTarget(null)}
            onInsertBefore={() =>
              void store.insertSetBefore(typeTarget.entryId, typeTarget.setId)
            }
            onDelete={() => void store.removeSet(typeTarget.entryId, typeTarget.setId)}
            // Un exercice sans aucune serie n'a plus de sens : c'est l'exercice
            // entier qu'on retire alors, depuis son propre menu.
            canDelete={(entry?.sets.length ?? 0) > 1}
            // Toujours en deux taps pendant la seance : supprimer une serie
            // par megarde, validee ou non, coupait le fil de l'entrainement.
            confirmDelete
          />
        );
      })()}

    </div>
  );
}
