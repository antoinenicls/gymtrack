/**
 * Le repos choisi dans les reglages s'applique aux exercices ajoutes a la
 * seance, et seulement quand on l'a fixe pour tous.
 */

import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { useWorkoutStore } from './workoutStore';
import { exerciseRepo, settingsRepo } from '@/services/repositories';
import type { Exercise } from '@/types/domain';

const SQUAT: Exercise = {
  id: 'ex-squat-repos',
  name: 'Squat barre',
  muscleGroup: 'quadriceps',
  equipment: 'barre',
  defaultRestSec: 240,
  isCustom: false,
  createdAt: 1,
};

const store = () => useWorkoutStore.getState();

describe('repos par defaut des reglages', () => {
  beforeEach(async () => {
    await store().cancel();
    await exerciseRepo.save(SQUAT);
  });

  it('sans reglage, l’exercice garde son propre repos', async () => {
    await settingsRepo.patch({ fixedRest: false, defaultRestSec: 90 });
    await store().startEmpty();
    await store().addExercises([SQUAT.id]);
    expect(store().workout!.entries[0]!.restSec).toBe(240);
  });

  it('repos fixe : tous les exercices ajoutes le prennent', async () => {
    await settingsRepo.patch({ fixedRest: true, defaultRestSec: 90 });
    await store().startEmpty();
    await store().addExercises([SQUAT.id]);
    expect(store().workout!.entries[0]!.restSec).toBe(90);
  });

  it('une base d’avant le reglage garde le repos de chaque exercice', async () => {
    const settings = await settingsRepo.get();
    delete settings.fixedRest;
    await settingsRepo.save(settings);
    await store().startEmpty();
    await store().addExercises([SQUAT.id]);
    expect(store().workout!.entries[0]!.restSec).toBe(240);
  });
});
