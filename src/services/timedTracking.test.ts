/**
 * Exercices chronometres et donnees deja sur les telephones.
 *
 * Les champs ajoutes (`tracking`, `durationSec`, `speedKmh`, `inclinePct` et
 * leurs cibles) sont optionnels : DB_VERSION ne bouge pas, aucune migration ne
 * tourne. Ces tests verrouillent ce que cela promet :
 *  - une base d'avant s'ouvre telle quelle, rien n'est reecrit ni perdu ;
 *  - la mise a jour du catalogue (SEED_VERSION 3) ajoute le cardio et passe le
 *    gainage en duree SEULEMENT s'il n'a jamais servi ;
 *  - une sauvegarde emporte et restaure les nouveaux champs.
 */

import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Exercise, Routine, Settings, Workout } from '@/types/domain';

/**
 * Le seed est verrouille par une promesse au niveau du module : on recharge
 * les modules a chaque test pour pouvoir le rejouer, sur une base videe.
 */
async function freshModules() {
  vi.resetModules();
  const db = await import('./db');
  db.resetDbCache();
  const conn = await db.getDb();
  for (const name of Array.from(conn.objectStoreNames)) {
    const tx = conn.transaction(name as never, 'readwrite');
    await tx.objectStore(name as never).clear();
    await tx.done;
  }
  const repos = await import('./repositories');
  const backup = await import('./backup');
  return { ...db, conn, ...repos, ...backup };
}

const gainage = (id: string): Exercise => ({
  id,
  name: 'Gainage',
  muscleGroup: 'abdominaux',
  equipment: 'poids du corps',
  defaultRestSec: 60,
  isCustom: false,
  createdAt: 1,
});

const developpe: Exercise = {
  id: 'dc',
  name: 'Développé couché',
  muscleGroup: 'pectoraux',
  equipment: 'barre',
  defaultRestSec: 180,
  defaultBarWeightKg: 20,
  isCustom: false,
  createdAt: 1,
};

/** Seance d'avant la fonction : le gainage chiffre en « repetitions ». */
const oldWorkout = (exerciseId: string): Workout => ({
  id: 'w-old',
  name: 'Abdos',
  routineId: null,
  startedAt: 1_700_000_000_000,
  endedAt: 1_700_000_100_000,
  durationSec: 100,
  notes: '',
  entries: [
    {
      id: 'e1',
      exerciseId,
      sets: [{ id: 's1', type: 'normale', weightKg: 0, reps: 60, rpe: null, done: true }],
      notes: '',
      restSec: 60,
      supersetGroup: null,
      order: 0,
    },
  ],
});

/** Base telle qu'elle est aujourd'hui chez un utilisateur : catalogue v2. */
async function seedV2(
  m: Awaited<ReturnType<typeof freshModules>>,
  exercises: Exercise[],
  workouts: Workout[] = [],
): Promise<void> {
  for (const e of exercises) await m.conn.put('exercises', e);
  for (const w of workouts) await m.conn.put('workouts', w);
  const settings: Settings = { ...m.DEFAULT_SETTINGS, seedVersion: 2 };
  await m.conn.put('settings', settings);
}

describe('mise a jour du catalogue (SEED_VERSION 3)', () => {
  beforeEach(() => {
    vi.resetModules();
  });

  it('ajoute le cardio au chrono et passe un gainage jamais fait en duree', async () => {
    const m = await freshModules();
    await seedV2(m, [gainage('g'), developpe]);

    await m.exerciseRepo.seedIfNeeded();

    const all = await m.exerciseRepo.all();
    const byName = new Map(all.map((e) => [e.name, e]));
    expect(byName.get('Marche inclinée')?.tracking).toBe('tapis');
    expect(byName.get('Course sur tapis')?.tracking).toBe('tapis');
    expect(byName.get('Vélo')?.tracking).toBe('duree');
    expect(byName.get('Rameur')?.tracking).toBe('duree');

    // Le gainage garde son identifiant et tout le reste : seul le mode s'ajoute.
    expect(await m.exerciseRepo.get('g')).toEqual({ ...gainage('g'), tracking: 'duree' });
    // Les exercices en charge ne sont pas touches.
    expect(await m.exerciseRepo.get('dc')).toEqual(developpe);
    // Pas de doublon de gainage.
    expect(all.filter((e) => e.name === 'Gainage')).toHaveLength(1);
  });

  it('laisse en repetitions un gainage deja travaille, sans rien reecrire', async () => {
    const m = await freshModules();
    const workout = oldWorkout('g');
    await seedV2(m, [gainage('g')], [workout]);

    await m.exerciseRepo.seedIfNeeded();

    expect(await m.exerciseRepo.get('g')).toEqual(gainage('g'));
    expect(await m.workoutRepo.get('w-old')).toEqual(workout);
  });

  it('laisse en repetitions un gainage present dans une routine', async () => {
    const m = await freshModules();
    await seedV2(m, [gainage('g')]);
    const routine: Routine = {
      id: 'r',
      name: 'Abdos',
      folderId: null,
      createdAt: 0,
      updatedAt: 0,
      lastPerformedAt: null,
      items: [
        {
          id: 'i',
          exerciseId: 'g',
          sets: [{ id: 's', type: 'normale', targetWeightKg: null, targetReps: 60, targetRpe: null }],
          restSec: 60,
          supersetGroup: null,
          notes: '',
          order: 0,
        },
      ],
    };
    await m.conn.put('routines', routine);

    await m.exerciseRepo.seedIfNeeded();

    expect((await m.exerciseRepo.get('g'))?.tracking).toBeUndefined();
    expect(await m.routineRepo.get('r')).toEqual(routine);
  });

  it('ne touche pas un gainage cree par l’athlete', async () => {
    const m = await freshModules();
    const perso = { ...gainage('perso'), isCustom: true };
    await seedV2(m, [perso]);

    await m.exerciseRepo.seedIfNeeded();

    expect(await m.exerciseRepo.get('perso')).toEqual(perso);
  });

  it('seme le gainage en duree sur une installation neuve', async () => {
    const m = await freshModules();
    await m.exerciseRepo.seedIfNeeded();
    const g = (await m.exerciseRepo.all()).find((e) => e.name === 'Gainage');
    expect(g?.tracking).toBe('duree');
  });
});

describe('donnees enregistrees', () => {
  it('relit a l’identique une seance chronometree', async () => {
    const m = await freshModules();
    const workout: Workout = {
      ...oldWorkout('tapis'),
      id: 'w-new',
      entries: [
        {
          id: 'e',
          exerciseId: 'tapis',
          sets: [
            {
              id: 's',
              type: 'normale',
              weightKg: null,
              reps: null,
              rpe: null,
              done: true,
              durationSec: 1800,
              speedKmh: 5.5,
              inclinePct: 12,
            },
          ],
          notes: '',
          restSec: 60,
          supersetGroup: null,
          order: 0,
        },
      ],
    };
    await m.workoutRepo.save(workout);
    expect(await m.workoutRepo.get('w-new')).toEqual(workout);
  });

  it('emporte les champs chronometres dans une sauvegarde et les restaure', async () => {
    const m = await freshModules();
    const tapis: Exercise = {
      id: 'tapis',
      name: 'Marche inclinée',
      muscleGroup: 'cardio',
      equipment: 'machine',
      defaultRestSec: 60,
      isCustom: false,
      tracking: 'tapis',
      createdAt: 1,
    };
    const routine: Routine = {
      id: 'r',
      name: 'Cardio',
      folderId: null,
      createdAt: 0,
      updatedAt: 0,
      lastPerformedAt: null,
      items: [
        {
          id: 'i',
          exerciseId: 'tapis',
          sets: [
            {
              id: 's',
              type: 'normale',
              targetWeightKg: null,
              targetReps: null,
              targetRpe: null,
              targetDurationSec: 1800,
              targetSpeedKmh: 5.5,
              targetInclinePct: 12,
            },
          ],
          restSec: 60,
          supersetGroup: null,
          notes: '',
          order: 0,
        },
      ],
    };
    await m.exerciseRepo.save(tapis);
    await m.routineRepo.save(routine);

    const file = m.parseBackup(JSON.stringify(await m.buildBackup()));
    // La sauvegarde garde le meme numero de schema : elle reste lisible par
    // l'app d'avant, qui ignore simplement les champs ajoutes.
    expect(file.schemaVersion).toBe(m.DB_VERSION);

    await m.conn.clear('exercises');
    await m.conn.clear('routines');
    await m.restoreBackup(file);

    expect(await m.exerciseRepo.get('tapis')).toEqual(tapis);
    expect((await m.routineRepo.get('r'))?.items[0]?.sets[0]).toEqual(routine.items[0]?.sets[0]);
  });
});
