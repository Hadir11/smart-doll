/** Nombre de pages pour `total` éléments (toujours au moins 1, même pour une liste vide). */
export function pageCount(total: number, pageSize: number): number {
  return Math.max(1, Math.ceil(total / pageSize));
}

/**
 * Renvoie les éléments de la page demandée.
 * Fonction pure : si la page dépasse le nombre de pages (ex. après une suppression),
 * elle est ramenée à la dernière page au lieu de renvoyer une liste vide.
 */
export function paginate<T>(items: readonly T[], page: number, pageSize: number): T[] {
  const current = Math.min(Math.max(1, page), pageCount(items.length, pageSize));
  const start = (current - 1) * pageSize;
  return items.slice(start, start + pageSize);
}

/**
 * Emplacements vides à ajouter après les éléments d'une page incomplète (la dernière) pour qu'elle garde la hauteur
 * d'une page pleine : la barre de pagination ne remonte donc pas. Aucun s'il n'y a qu'une page (pas de pagination).
 */
export function fillerSlots(total: number, shown: number, pageSize: number): number[] {
  if (total <= pageSize) return [];
  return Array.from({ length: Math.max(0, pageSize - shown) }, (_, i) => i);
}

/** Numéros à afficher, avec `null` pour les « … » : toujours la première, la dernière et la page courante ± 1. */
export function pageWindow(current: number, count: number): (number | null)[] {
  const wanted = new Set([1, count, current - 1, current, current + 1].filter(p => p >= 1 && p <= count));
  const sorted = [...wanted].sort((a, b) => a - b);
  const out: (number | null)[] = [];
  sorted.forEach((p, i) => {
    if (i > 0 && p - sorted[i - 1] > 1) out.push(null);
    out.push(p);
  });
  return out;
}
