/**
 * Copie de `list` ou l'element de rang `from` a ete pose au rang `to`.
 *
 * Les autres gardent leur ordre relatif : c'est ce que montre l'ecran pendant
 * le glisser (ils s'ecartent pour faire place), donc ce qui doit s'enregistrer.
 */
export function moveItem<T>(list: readonly T[], from: number, to: number): T[] {
  const next = [...list];
  if (from < 0 || from >= next.length || to < 0 || to >= next.length) return next;
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved as T);
  return next;
}
