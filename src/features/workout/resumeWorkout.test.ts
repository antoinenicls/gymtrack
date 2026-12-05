/**
 * Reprendre une seance terminee par erreur.
 *
 * Le cas vecu : « Terminer » touche alors qu'il restait des exercices. La
 * seance doit pouvoir redevenir la seance en cours, se completer, puis se
 * terminer a nouveau, sans rien perdre ni dupliquer en chemin.
 */

import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { sessionClockStart, useWorkoutStore } from './workoutStore';
import {
  activeSessionRepo,
  exerciseRepo,
  recordRepo,
  workoutRepo,
} from '@/services/repositories';
import type { Exercise } from '@/types/domain';

const SQUAT: Exercise = {
  id: 'ex-squat',
  name: 'Squat barre',
  muscleGroup: 'quadriceps',
  equipment: 'barre',
  defaultRestSec: 0,
  isCustom: false,
  createdAt: 1,
};

const store = () => useWorkoutStore.getState();

/** Seance d'une serie validee a 100 kg x 5, terminee. */
async function seanceTerminee(): Promise<string> {
  await store().startEmpty();
  await store().addExercises([SQUAT.id]);
  const entry = store().workout!.entries[0]!;
  const setId = entry.sets[0]!.id;
  await store().updateSet(entry.id, setId, { weightKg: 100, reps: 5 });
  await store().toggleSetDone(entry.id, setId);
  const finished = await store().finish();
  return finished!.id;
}

const BENCH: Exercise = { ...SQUAT, id: 'ex-bench', name: 'Développé couché', muscleGroup: 'pectoraux' };

/**
 * Seance terminee trop tot : 1 serie de squat faite sur 3 prevues, et le
 * developpe couche (avec sa note) pas encore commence.
 */
async function seanceInterrompue(): Promise<string> {
  await store().startEmpty();
  await store().addExercises([SQUAT.id, BENCH.id]);
  const [squat, bench] = store().workout!.entries;
  const first = squat!.sets[0]!.id;
  await store().updateSet(squat!.id, first, { weightKg: 100, reps: 5 });
  await store().addSet(squat!.id);
  await store().addSet(squat!.id);
  await store().setEntryNotes(bench!.id, 'Prise serrée');
  await store().toggleSetDone(squat!.id, first);
  const finished = await store().finish();
  return finished!.id;
}

describe('reprise d’une seance terminee', () => {
  beforeEach(async () => {
    await store().cancel();
    await recordRepo.clear();
    for (const w of await workoutRepo.all()) await workoutRepo.remove(w.id);
    await exerciseRepo.save(SQUAT);
    await exerciseRepo.save(BENCH);
  });

  it('rouvre la seance avec ses series validees et la retire de l’historique', async () => {
    const id = await seanceTerminee();

    expect(await store().resume(id)).toBe(true);

    const workout = store().workout!;
    expect(workout.id).toBe(id);
    expect(workout.endedAt).toBeNull();
    expect(workout.entries[0]!.sets[0]!.done).toBe(true);
    // Toujours un record : la serie reste comparee a l'historique SANS elle.
    expect(workout.entries[0]!.sets[0]!.prKinds).toContain('charge');
    expect(await workoutRepo.all()).toHaveLength(0);
    expect((await recordRepo.get(SQUAT.id))?.bestWeight?.weightKg).toBe(100);
    expect((await activeSessionRepo.get())?.resumed?.original.id).toBe(id);
  });

  it('se termine a nouveau en une seule seance, completee', async () => {
    const id = await seanceTerminee();
    await store().resume(id);
    await store().addSet(store().workout!.entries[0]!.id);
    const entry = store().workout!.entries[0]!;
    await store().updateSet(entry.id, entry.sets[1]!.id, { weightKg: 110, reps: 3 });
    await store().toggleSetDone(entry.id, entry.sets[1]!.id);
    await store().finish();

    const history = await workoutRepo.all();
    expect(history).toHaveLength(1);
    expect(history[0]!.id).toBe(id);
    expect(history[0]!.entries[0]!.sets).toHaveLength(2);
    expect((await recordRepo.get(SQUAT.id))?.bestWeight?.weightKg).toBe(110);
    expect(store().resumed).toBeNull();
  });

  it('annuler la reprise remet la seance d’origine dans l’historique', async () => {
    const id = await seanceTerminee();
    const before = await workoutRepo.get(id);
    await store().resume(id);
    await store().addSet(store().workout!.entries[0]!.id);
    await store().cancel();

    expect(await workoutRepo.get(id)).toEqual(before);
    expect((await recordRepo.get(SQUAT.id))?.bestWeight?.weightKg).toBe(100);
    expect(await activeSessionRepo.get()).toBeUndefined();
  });

  it('refuse si une seance tourne deja', async () => {
    const id = await seanceTerminee();
    await store().startEmpty();
    expect(await store().resume(id)).toBe(false);
    expect(await workoutRepo.get(id)).toBeDefined();
  });

  it('reprend avec ce qui restait a faire : series prevues et exercices pas commences', async () => {
    const id = await seanceInterrompue();
    // L'historique, lui, ne garde que le realise.
    const saved = (await workoutRepo.get(id))!;
    expect(saved.entries).toHaveLength(1);
    expect(saved.entries[0]!.sets).toHaveLength(1);

    await store().resume(id);

    const [squat, bench] = store().workout!.entries;
    expect(squat!.exerciseId).toBe(SQUAT.id);
    expect(squat!.sets.map((s) => [s.weightKg, s.reps, s.done])).toEqual([
      [100, 5, true],
      [100, 5, false],
      [100, 5, false],
    ]);
    expect(squat!.sets[0]!.prKinds).toContain('charge');
    expect(bench!.exerciseId).toBe(BENCH.id);
    expect(bench!.notes).toBe('Prise serrée');
    expect(bench!.sets[0]!.done).toBe(false);
    expect(store().workout!.entries.map((e) => e.order)).toEqual([0, 1]);
    // Le cliche ne suit pas dans la seance en cours : il appartient a la fin.
    expect(store().workout!.plannedEntries).toBeUndefined();
    expect((await activeSessionRepo.get())?.workout.entries).toHaveLength(2);
  });

  it('terminer a nouveau n’enregistre que le realise, et garde le nouveau reste', async () => {
    const id = await seanceInterrompue();
    await store().resume(id);
    const squat = store().workout!.entries[0]!;
    await store().toggleSetDone(squat.id, squat.sets[1]!.id);
    await store().finish();

    const saved = (await workoutRepo.get(id))!;
    expect(saved.entries).toHaveLength(1);
    expect(saved.entries[0]!.sets).toHaveLength(2);
    expect(saved.plannedEntries?.map((e) => e.sets.length)).toEqual([3, 1]);

    // Et une seconde reprise retrouve toujours tout.
    await store().resume(id);
    expect(store().workout!.entries.map((e) => e.sets.filter((s) => s.done).length)).toEqual([2, 0]);
  });

  it('une seance faite en entier ne garde pas de reste', async () => {
    const id = await seanceTerminee();
    expect((await workoutRepo.get(id))!.plannedEntries).toBeUndefined();
  });

  it('annuler la reprise remet la seance d’origine, reste compris', async () => {
    const id = await seanceInterrompue();
    const before = await workoutRepo.get(id);
    await store().resume(id);
    await store().cancel();
    expect(await workoutRepo.get(id)).toEqual(before);
  });

  it('un exercice supprime du catalogue entre-temps ne revient pas sans nom', async () => {
    const id = await seanceInterrompue();
    await exerciseRepo.remove(BENCH.id);
    await store().resume(id);
    expect(store().workout!.entries.map((e) => e.exerciseId)).toEqual([SQUAT.id]);
  });

  it('le chrono repart de la duree deja faite, pas du debut reel', () => {
    const original = {
      id: 'w',
      name: 'x',
      routineId: null,
      startedAt: 0,
      endedAt: 3_600_000,
      entries: [],
      notes: '',
      durationSec: 1800,
    };
    const start = sessionClockStart(
      { ...original, endedAt: null, durationSec: null },
      { original, resumedAt: 10_000_000 },
    );
    expect(start).toBe(10_000_000 - 1_800_000);
  });
});
