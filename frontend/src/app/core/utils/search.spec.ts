import { Child, Topic } from '../models/api.models';
import { fold, highlight, searchLessons } from './search';

const kids: Child[] = [
  { id: 1, parent_id: 1, name: 'Youssef', age: 8, doll_id: 'doll1' },
  { id: 2, parent_id: 1, name: 'baya', age: 4, doll_id: 'doll1' },
  { id: 3, parent_id: 1, name: 'ali', age: 10, doll_id: 'doll1' },
];
const topic = (id: number, child_id: number, title: string, active = true): Topic =>
  ({ id, parent_id: 1, child_id, title, subject: null, content: '', active });

describe('highlight', () => {
  it('surligne chaque occurrence, sans toucher au texte d’origine', () => {
    expect(highlight('Les additions', 'di')).toEqual([
      { text: 'Les ad', match: false }, { text: 'di', match: true }, { text: 'tions', match: false },
    ]);
    expect(highlight('banana', 'an').filter(s => s.match).length).toBe(2);
  });
  it('ignore la casse et les accents', () => {
    expect(highlight('Éléphant', 'ele')).toEqual([{ text: 'Élé', match: true }, { text: 'phant', match: false }]);
    expect(highlight('histoire', 'HIS')[0]).toEqual({ text: 'his', match: true });
  });
  it('sans recherche ou sans résultat : un seul morceau non surligné', () => {
    expect(highlight('histoire', '  ')).toEqual([{ text: 'histoire', match: false }]);
    expect(highlight('histoire', 'zz')).toEqual([{ text: 'histoire', match: false }]);
  });
  it('recompose exactement le texte d’origine', () => {
    const text = 'Géographie du monde';
    expect(highlight(text, 'o').map(s => s.text).join('')).toBe(text);
  });
});

describe('searchLessons', () => {
  const topics = [
    topic(1, 1, 'histoire'), topic(2, 2, 'histoire'), topic(3, 3, 'Math'),
    topic(4, 2, 'Les additions', false), topic(5, 1, 'Géographie'),
  ];

  it('une lettre : tous les titres qui la contiennent, regroupés avec leurs enfants', () => {
    const hits = searchLessons(topics, kids, 'h');
    expect(hits.map(h => h.title)).toEqual(['histoire', 'Géographie', 'Math']);
    expect(hits[0].children.map(c => c.child.name)).toEqual(['baya', 'Youssef']);   // même titre = une seule ligne, deux enfants
  });
  it('les titres qui commencent par la recherche passent en premier', () => {
    const zoo = [topic(1, 1, 'Le zoo'), topic(2, 1, 'Zoo magique')];
    expect(searchLessons(zoo, kids, 'zoo').map(h => h.title)).toEqual(['Zoo magique', 'Le zoo']);
  });
  it('garde l’état actif/inactif de chaque enfant et l’identifiant de sa leçon', () => {
    const [hit] = searchLessons(topics, kids, 'addition');
    expect(hit.children).toEqual([{ child: kids[1], topicId: 4, active: false }]);
  });
  it('recherche vide ou sans résultat : liste vide', () => {
    expect(searchLessons(topics, kids, '   ')).toEqual([]);
    expect(searchLessons(topics, kids, 'zzz')).toEqual([]);
  });
  it('ignore une leçon dont l’enfant n’existe plus', () => {
    expect(searchLessons([topic(9, 99, 'histoire')], kids, 'his')).toEqual([]);
  });
  it('fold retire accents et majuscules', () => {
    expect(fold('Éléphant À')).toBe('elephant a');
  });
});
