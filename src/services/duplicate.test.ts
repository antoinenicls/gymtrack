/**
 * Dupliquer une seance ou un dossier ne doit RIEN partager avec l'original.
 *
 * Le piege : un identifiant de serie commun aux deux copies, et modifier l'une
 * modifie l'autre au premier enregistrement. On verifie aussi ce que voit
 * l'utilisateur : ou se pose la copie, et dans quel ordre.
 */

import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { folderRepo, wipeAllData, routineRepo } from './repositories';
import type { Routine } from '@/types/domain';

function routine(id: string, folderId: string | null, partial: Partial<Routine> = {}): Routine {
  return {
    id,
    name: id.toUpperCase(),
    folderId,
    items: [
      {
        id: `${id}-item`,
        exerciseId: 'ex-1',
        sets: [{ id: `${id}-set`, type: 'normale', weightKg: 80, reps: 8 }],
        restSec: 120,
        supersetGroup: null,
        notes: '',
        order: 0,
      },
    ],
    createdAt: 1,
    updatedAt: 1,
    lastPerformedAt: 123,
    ...partial,
  } as Routine;
}

const ids = (r: Routine): string[] => [
  r.id,
  ...r.items.flatMap((item) => [item.id, ...item.sets.map((s) => s.id)]),
];

describe('duplication', () => {
  beforeEach(async () => {
    await wipeAllData();
  });

  it('copie une seance sans partager un seul identifiant', async () => {
    await routineRepo.save(routine('push', null));
    const copy = await routineRepo.duplicate('push');

    expect(copy?.name).toBe('PUSH (copie)');
    expect(copy?.lastPerformedAt).toBeNull();
    const original = (await routineRepo.get('push'))!;
    for (const id of ids(copy!)) expect(ids(original)).not.toContain(id);
  });

  it('copie un dossier et ses seances, juste sous l’original', async () => {
    const a = await folderRepo.create('Bloc 1');
    const b = await folderRepo.create('Bloc 2');
    await routineRepo.save(routine('push', a.id));
    await routineRepo.save(routine('pull', a.id));
    await routineRepo.save(routine('legs', b.id));
    await routineRepo.reorder(['pull', 'push']);

    const copy = await folderRepo.duplicate(a.id);
    expect(copy?.name).toBe('Bloc 1 (copie)');

    const folders = await folderRepo.all();
    expect(folders.map((f) => f.name)).toEqual(['Bloc 1', 'Bloc 1 (copie)', 'Bloc 2']);

    const all = await routineRepo.all();
    const inside = all.filter((r) => r.folderId === copy!.id);
    // Memes noms, meme ordre que dans l'original.
    expect(inside.map((r) => r.name)).toEqual(['PULL', 'PUSH']);
    // L'original n'a pas bouge, l'autre dossier non plus.
    expect(all.filter((r) => r.folderId === a.id)).toHaveLength(2);
    expect(all.filter((r) => r.folderId === b.id)).toHaveLength(1);

    const originalIds = all.filter((r) => r.folderId !== copy!.id).flatMap(ids);
    for (const id of inside.flatMap(ids)) expect(originalIds).not.toContain(id);
    for (const r of inside) expect(r.lastPerformedAt).toBeNull();
  });

  it('copie aussi un dossier vide', async () => {
    const a = await folderRepo.create('Vide');
    const copy = await folderRepo.duplicate(a.id);
    expect((await folderRepo.all()).map((f) => f.id)).toEqual([a.id, copy!.id]);
  });
});
