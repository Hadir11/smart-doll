import { Child, Topic } from '../models/api.models';

/** Texte comparable : sans accents ni majuscules (« Éléphant » correspond à « ele »). */
export function fold(s: string): string {
  return s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

export interface Segment {
  text: string;
  match: boolean;
}

/**
 * Découpe `text` en morceaux, ceux qui contiennent la recherche étant marqués `match`.
 * La recherche ignore les accents et la casse ; le texte d'origine est conservé tel quel.
 */
export function highlight(text: string, query: string): Segment[] {
  const q = fold(query.trim());
  if (!q || !text) return [{ text, match: false }];

  // Texte « plié » + position de chaque caractère plié dans le texte d'origine
  let folded = '';
  const origin: number[] = [];
  let pos = 0;
  for (const ch of text) {
    const f = fold(ch);
    for (let k = 0; k < f.length; k++) origin.push(pos);
    folded += f;
    pos += ch.length;
  }

  const segments: Segment[] = [];
  let last = 0;   // fin du dernier morceau déjà émis (dans le texte d'origine)
  let from = 0;
  for (let at = folded.indexOf(q, from); at !== -1; at = folded.indexOf(q, from)) {
    let end = at + q.length;
    while (end < origin.length && origin[end] === origin[end - 1]) end++;   // un caractère d'origine entier
    const start = origin[at];
    const stop = end < origin.length ? origin[end] : text.length;
    if (start > last) segments.push({ text: text.slice(last, start), match: false });
    segments.push({ text: text.slice(start, stop), match: true });
    last = stop;
    from = end;
  }
  if (last < text.length) segments.push({ text: text.slice(last), match: false });
  return segments.length > 0 ? segments : [{ text, match: false }];
}

/** Une leçon trouvée, avec les enfants auxquels elle est affectée (une leçon appartient à un seul enfant : même titre = même leçon). */
export interface LessonHit {
  title: string;
  /** Un élément par enfant, avec l'identifiant de SA copie de la leçon. */
  children: { child: Child; topicId: number; active: boolean }[];
}

/**
 * Leçons dont le titre contient la recherche (accents et majuscules ignorés), regroupées par titre.
 * Les titres qui commencent par la recherche passent d'abord, puis l'ordre alphabétique.
 */
export function searchLessons(topics: Topic[], children: Child[], query: string): LessonHit[] {
  const q = fold(query.trim());
  if (!q) return [];
  const byId = new Map(children.map(c => [c.id, c]));
  const groups = new Map<string, LessonHit>();

  for (const t of topics) {
    const key = fold(t.title.trim());
    const child = byId.get(t.child_id);
    if (!key.includes(q) || !child) continue;
    const hit = groups.get(key) ?? { title: t.title.trim(), children: [] };
    hit.children.push({ child, topicId: t.id, active: t.active });
    groups.set(key, hit);
  }

  const startsWith = (h: LessonHit) => (fold(h.title).startsWith(q) ? 0 : 1);
  return [...groups.values()]
    .map(h => ({ ...h, children: [...h.children].sort((a, b) => a.child.name.localeCompare(b.child.name, 'fr')) }))
    .sort((a, b) => startsWith(a) - startsWith(b) || a.title.localeCompare(b.title, 'fr'));
}
