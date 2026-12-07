import { TestBed } from '@angular/core/testing';
import { Child, Topic } from '../../../core/models/api.models';
import { LessonPick, LessonSearch } from './lesson-search';

const kids: Child[] = [
  { id: 1, parent_id: 1, name: 'Youssef', age: 8, doll_id: 'doll1' },
  { id: 2, parent_id: 1, name: 'baya', age: 4, doll_id: 'doll1' },
];
const topics: Topic[] = [
  { id: 1, parent_id: 1, child_id: 1, title: 'histoire', subject: null, content: '', active: true },
  { id: 2, parent_id: 1, child_id: 2, title: 'histoire', subject: null, content: '', active: true },
  { id: 3, parent_id: 1, child_id: 2, title: 'Math', subject: null, content: '', active: true },
];

describe('LessonSearch', () => {
  function setup() {
    TestBed.configureTestingModule({ imports: [LessonSearch] });
    const fixture = TestBed.createComponent(LessonSearch);
    fixture.componentRef.setInput('topics', topics);
    fixture.componentRef.setInput('children', kids);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const picks: LessonPick[] = [];
    fixture.componentInstance.picked.subscribe(p => picks.push(p));
    const type = (v: string) => {
      const input = el.querySelector<HTMLInputElement>('input')!;
      input.value = v;
      input.dispatchEvent(new Event('input'));
      fixture.detectChanges();
    };
    return { fixture, el, type, picks };
  }

  it('rien n’est affiché tant qu’on n’a rien tapé', () => {
    const { el } = setup();
    expect(el.querySelector('[role="region"]')).toBeNull();
  });

  it('dès une lettre : titres trouvés, texte surligné et enfants concernés dessous', () => {
    const { el, type } = setup();
    type('his');
    const items = el.querySelectorAll('li');
    expect(items.length).toBe(1);
    expect(el.querySelector('mark')?.textContent).toBe('his');
    const names = [...items[0].querySelectorAll('button')].map(b => b.textContent?.trim().split(/\s+/).pop());
    expect(names).toEqual(['baya', 'Youssef']);
  });

  it('aucun résultat : message clair', () => {
    const { el, type } = setup();
    type('zzz');
    expect(el.textContent).toContain('Aucune leçon ne contient « zzz »');
  });

  it('un clic sur un enfant émet sa leçon et ferme la liste', () => {
    const { el, fixture, type, picks } = setup();
    type('math');
    el.querySelector<HTMLButtonElement>('li button')!.click();
    fixture.detectChanges();
    expect(picks).toEqual([{ childId: 2, topicId: 3 }]);
    expect(el.querySelector('[role="region"]')).toBeNull();
  });

  it('la croix efface la recherche ; un clic ailleurs ferme la liste', () => {
    const { el, fixture, type } = setup();
    type('his');
    document.body.click();
    fixture.detectChanges();
    expect(el.querySelector('[role="region"]')).toBeNull();
    type('his');
    el.querySelector<HTMLButtonElement>('button[aria-label="Effacer la recherche"]')!.click();
    fixture.detectChanges();
    expect(el.querySelector<HTMLInputElement>('input')!.value).toBe('');
  });
});
