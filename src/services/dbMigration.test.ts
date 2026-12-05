/**
 * Migrations du schema IndexedDB.
 *
 * Les donnees ne vivent que sur le telephone de chaque utilisateur : une
 * migration ratee ne se rattrape pas en revenant a la version precedente de
 * l'app (un appareil migre ne s'ouvre plus avec l'ancien code). Ces tests
 * construisent une base telle qu'elle existait dans une version passee,
 * remplie de donnees, puis l'ouvrent avec le code actuel et verifient que
 * rien n'est perdu.
 *
 * Modele pour la prochaine migration (DB_VERSION 4 -> 5) : ajouter un cas
 * « base v4 -> version actuelle » qui recree les magasins de la v4 (ceux du
 * cas v3 + `datacheckOutbox`) via `seed`, y ecrit des donnees representatives,
 * appelle `openCurrent()` et verifie chaque enregistrement, en plus de ce que
 * la v5 ajoute.
 */

import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { deleteDB, openDB, type IDBPDatabase } from 'idb';
import { DB_NAME, DB_VERSION, getDb, resetDbCache } from './db';

/** Magasins et index de la v1, recopies tels quels de l'upgrade d'origine. */
function createStoresV1(db: IDBPDatabase): void {
  const exercises = db.createObjectStore('exercises', { keyPath: 'id' });
  exercises.createIndex('by-muscle', 'muscleGroup');
  exercises.createIndex('by-name', 'name');
  const workouts = db.createObjectStore('workouts', { keyPath: 'id' });
  workouts.createIndex('by-started', 'startedAt');
  const routines = db.createObjectStore('routines', { keyPath: 'id' });
  routines.createIndex('by-updated', 'updatedAt');
  db.createObjectStore('records', { keyPath: 'exerciseId' });
  db.createObjectStore('settings', { keyPath: 'id' });
  db.createObjectStore('activeSession', { keyPath: 'id' });
}

/** Ecrit des enregistrements bruts dans une base d'une version passee. */
async function seed(
  version: number,
  createStores: (db: IDBPDatabase) => void,
  rows: Record<string, unknown[]>,
): Promise<void> {
  const db = await openDB(DB_NAME, version, { upgrade: (d) => createStores(d) });
  for (const [store, values] of Object.entries(rows)) {
    const tx = db.transaction(store, 'readwrite');
    for (const value of values) await tx.store.put(value);
    await tx.done;
  }
  db.close();
}

/** Ouvre la base avec le code actuel, comme au lancement de l'app. */
async function openCurrent() {
  resetDbCache();
  return getDb();
}

const workout = {
  id: 'w1',
  name: 'Push',
  routineId: 'r1',
  startedAt: 1_700_000_000_000,
  endedAt: 1_700_003_600_000,
  durationSec: 3600,
  notes: 'Bonne séance',
  entries: [{ id: 'e1', exerciseId: 'bench', sets: [{ weightKg: 80, reps: 8 }] }],
};
const record = { exerciseId: 'bench', bestE1rm: 100, achievedAt: 1_700_000_000_000 };
const settings = { id: 'settings', unit: 'kg' };

beforeEach(async () => {
  resetDbCache();
  await deleteDB(DB_NAME);
});

afterEach(async () => {
  (await getDb()).close();
  resetDbCache();
});

describe('migrations IndexedDB', () => {
  it('ouvre une base vide directement dans la version actuelle', async () => {
    const db = await openCurrent();
    expect(db.version).toBe(DB_VERSION);
    expect(Array.from(db.objectStoreNames).sort()).toEqual([
      'activeSession',
      'datacheckOutbox',
      'exercises',
      'records',
      'routineFolders',
      'routines',
      'settings',
      'workouts',
    ]);
  });

  it('base v1 -> actuelle : historique intact, routines dépliées et rangées à la racine', async () => {
    await seed(1, createStoresV1, {
      workouts: [workout],
      records: [record],
      settings: [settings],
      routines: [
        {
          id: 'r1',
          name: 'Push',
          updatedAt: 1,
          items: [
            {
              id: 'i1',
              exerciseId: 'bench',
              targetSets: 3,
              targetReps: 8,
              targetWeightKg: 80,
              restSec: 150,
              order: 0,
            },
          ],
        },
      ],
    });

    const db = await openCurrent();
    expect(db.version).toBe(DB_VERSION);

    // Ce que la migration ne doit jamais toucher.
    expect(await db.get('workouts', 'w1')).toEqual(workout);
    expect(await db.get('records', 'bench')).toEqual(record);
    expect(await db.get('settings', 'settings')).toEqual(settings);

    // v2 : le compteur de series devient une serie par ligne, cible repetee.
    const routine = await db.get('routines', 'r1');
    expect(routine?.name).toBe('Push');
    expect(routine?.items).toHaveLength(1);
    const item = routine!.items[0]!;
    expect(item.restSec).toBe(150);
    expect(item.sets).toHaveLength(3);
    for (const set of item.sets) {
      expect(set).toMatchObject({ type: 'normale', targetWeightKg: 80, targetReps: 8 });
    }

    // v3 : aucune routine n'est rangee dans un dossier sans demande.
    expect(routine?.folderId).toBeNull();
  });

  it('base v3 -> actuelle : aucune donnée lue ni réécrite', async () => {
    const routine = {
      id: 'r1',
      name: 'Pull',
      updatedAt: 1,
      folderId: 'f1',
      items: [{ id: 'i1', exerciseId: 'row', sets: [{ id: 's1', type: 'normale' }] }],
    };
    const folder = { id: 'f1', name: 'Haut du corps' };
    await seed(
      3,
      (db) => {
        createStoresV1(db);
        db.createObjectStore('routineFolders', { keyPath: 'id' });
      },
      { workouts: [workout], routines: [routine], routineFolders: [folder] },
    );

    const db = await openCurrent();
    expect(db.version).toBe(DB_VERSION);
    expect(await db.get('workouts', 'w1')).toEqual(workout);
    expect(await db.get('routines', 'r1')).toEqual(routine);
    expect(await db.get('routineFolders', 'f1')).toEqual(folder);
    expect(db.objectStoreNames.contains('datacheckOutbox')).toBe(true);
  });
});
