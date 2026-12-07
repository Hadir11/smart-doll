import { TestBed } from '@angular/core/testing';
import { Attempt, CurrentSession, DollStatus } from '../../../core/models/api.models';
import { DollFace } from '../../../shared/ui/doll-face/doll-face';
import { LessonBanner } from './lesson-banner';
import { StatCard, countAt } from './stat-card';
import { WelcomeCard } from './welcome-card';

const session: CurrentSession = { id: 1, child_id: 1, child_name: 'Test', topic_id: 1, topic_title: 'Additions', question_number: 3 };
const attempt = (ok: boolean): Attempt => ({ question: 'q', child_answer: 'a', is_correct: ok, difficulty: 1, created_at: '2026-11-29T10:00:00Z' });
const status = (over: Partial<DollStatus>): DollStatus => ({ online: true, last_seen: null, busy: false, session: null, ...over });

describe('DollFace', () => {
  it('change de mine et de mouvement selon l’humeur', () => {
    const fixture = TestBed.createComponent(DollFace);
    fixture.componentRef.setInput('mood', 'sleep');
    fixture.detectChanges();
    const svg = fixture.nativeElement.querySelector('svg') as SVGElement;
    expect(svg.getAttribute('aria-label')).toBe('La poupée dort');
    expect(svg.getAttribute('class') ?? '').not.toContain('doll-');

    fixture.componentRef.setInput('mood', 'talk');
    fixture.detectChanges();
    expect(svg.getAttribute('class')).toContain('doll-bounce');
  });
});

describe('LessonBanner', () => {
  it('affiche le numéro de question sans total et une étoile par réponse', () => {
    const fixture = TestBed.createComponent(LessonBanner);
    fixture.componentRef.setInput('session', session);
    fixture.componentRef.setInput('attempts', [attempt(true), attempt(false)]);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Question 3');
    expect(el.textContent).not.toContain('sur');
    expect(el.querySelectorAll('li').length).toBe(2);
    expect(el.querySelector('[aria-label="Bonne réponse"]')).toBeTruthy();
    expect(el.querySelector('[aria-label="Mauvaise réponse"]')).toBeTruthy();
  });
});

describe('WelcomeCard', () => {
  function text(s: DollStatus | null): string {
    const fixture = TestBed.createComponent(WelcomeCard);
    fixture.componentRef.setInput('status', s);
    fixture.detectChanges();
    return (fixture.nativeElement as HTMLElement).textContent ?? '';
  }

  it('adapte le message à l’état réel de la poupée', () => {
    expect(text(status({ online: false }))).toContain('La poupée dort');
    expect(text(status({}))).toContain('La poupée est prête');
    expect(text(status({}))).toContain('Choisissez un enfant et une leçon');
    expect(text(status({ busy: true }))).toContain('La poupée est occupée');
    expect(text(status({ busy: true, session }))).toContain('Test apprend « Additions »');
  });

  it('sans enfant : accueil neutre, bouton « Ajouter un enfant », jamais « Chargement… »', () => {
    const fixture = TestBed.createComponent(WelcomeCard);
    fixture.componentRef.setInput('status', null);
    fixture.componentRef.setInput('hasChildren', false);
    let added = 0;
    fixture.componentInstance.addChild.subscribe(() => added++);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Bonjour !');
    expect(el.textContent).toContain('Ajoutez un enfant, puis créez des leçons à lancer avec la poupée.');
    expect(el.textContent).not.toContain('Chargement');
    expect(el.textContent).not.toContain('Hors ligne');
    el.querySelector<HTMLButtonElement>('button')!.click();
    expect(added).toBe(1);

    fixture.componentRef.setInput('dollName', 'Luna');
    fixture.detectChanges();
    expect(el.textContent).toContain('Bonjour, je suis Luna !');
    expect(el.textContent).toContain('avec Luna.');
  });

  it('utilise le nom de la poupée quand il existe', () => {
    const named = (s: DollStatus | null) => {
      const fixture = TestBed.createComponent(WelcomeCard);
      fixture.componentRef.setInput('status', s);
      fixture.componentRef.setInput('dollName', 'Luna');
      fixture.detectChanges();
      return (fixture.nativeElement as HTMLElement).textContent ?? '';
    };
    expect(named(status({ online: false }))).toContain('Luna dort');
    expect(named(status({}))).toContain('Luna est prête');
    expect(named(status({ busy: true }))).toContain('Luna est occupée');
    expect(named(status({ busy: true, session }))).toContain('Test apprend « Additions » avec Luna.');
    expect(named(status({}))).not.toContain('La poupée est prête');
  });
});

describe('StatCard', () => {
  it('countAt monte de 0 à la valeur finale', () => {
    expect(countAt(80, 0)).toBe(0);
    expect(countAt(80, 0.5)).toBeGreaterThan(40);
    expect(countAt(80, 1)).toBe(80);
    expect(countAt(80, 3)).toBe(80);
  });

  it('affiche « — » sans valeur et trace la mini-courbe avec au moins deux points', () => {
    const fixture = TestBed.createComponent(StatCard);
    fixture.componentRef.setInput('label', 'Taux');
    fixture.componentRef.setInput('value', null);
    fixture.componentRef.setInput('spark', [null, 50, null]);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('—');
    expect(el.querySelector('svg[viewBox="0 0 100 28"] path')).toBeNull();          // un seul point réel : pas de courbe

    fixture.componentRef.setInput('spark', [10, 50, null, 30]);
    fixture.detectChanges();
    expect(el.querySelector('svg[viewBox="0 0 100 28"] path')).toBeTruthy();
  });

  it('sans courbe, la carte réserve la même place (même hauteur que les autres) et remplit sa case', () => {
    const fixture = TestBed.createComponent(StatCard);
    fixture.componentRef.setInput('label', 'Taux');
    fixture.componentRef.setInput('value', 45);
    fixture.componentRef.setInput('spark', [null, 50]);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.classList.contains('h-full')).toBe(true);
    expect(el.querySelector('.card')?.classList.contains('h-full')).toBe(true);
    expect(el.querySelector('div.h-8.items-end')).toBeTruthy();   // trait pointillé à la place de la courbe
  });
});

describe('AttemptList : niveau de difficulté', () => {
  it('affiche la pastille « Niveau n » pour chaque réponse, et rien si difficulty est null', async () => {
    const { AttemptList } = await import('./attempt-list');
    const fixture = TestBed.createComponent(AttemptList);
    fixture.componentRef.setInput('attempts', [
      { ...attempt(true), difficulty: 2 },
      { ...attempt(false), difficulty: 3 },
      { ...attempt(true), difficulty: null },
    ]);
    fixture.detectChanges();
    const badges = [...(fixture.nativeElement as HTMLElement).querySelectorAll('.badge')].map(b => b.textContent?.trim());
    expect(badges).toEqual(['Niveau 2', 'Niveau 3']);
  });
});
