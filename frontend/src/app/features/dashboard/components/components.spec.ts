import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Child, DollStatus, Topic } from '../../../core/models/api.models';
import { StatusHighlight } from '../../../core/directives/status-highlight.directive';
import { LessonLauncher } from './lesson-launcher';

const child: Child = { id: 1, parent_id: 1, name: 'Test', age: 6, doll_id: 'doll1' };
const topic = (id: number, active: boolean): Topic => ({ id, parent_id: 1, title: `Leçon ${id}`, subject: null, content: 'c', active });
const status = (over: Partial<DollStatus> = {}): DollStatus => ({ online: true, last_seen: null, busy: false, session: null, ...over });

describe('LessonLauncher', () => {
  function setup(inputs: Record<string, unknown>) {
    TestBed.configureTestingModule({ imports: [LessonLauncher], providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(LessonLauncher);
    for (const [k, v] of Object.entries(inputs)) fixture.componentRef.setInput(k, v);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const startBtn = () => [...el.querySelectorAll('button')].find(b => b.textContent?.includes('Démarrer')) as HTMLButtonElement | undefined;
    return { fixture, el, startBtn };
  }

  it('propose uniquement les leçons actives', () => {
    const { el } = setup({ children: [child], topics: [topic(1, true), topic(2, false)], status: status() });
    const options = [...el.querySelectorAll('#launch-topic option')].map(o => o.textContent?.trim());
    expect(options).toEqual(['Leçon 1']);
  });

  it('active Démarrer quand la poupée est en ligne et libre, et émet child_id / topic_id', () => {
    const { fixture, startBtn } = setup({ children: [child], topics: [topic(7, true)], status: status() });
    const emitted: unknown[] = [];
    fixture.componentInstance.started.subscribe(v => emitted.push(v));
    expect(startBtn()?.disabled).toBe(false);
    startBtn()?.click();
    expect(emitted).toEqual([{ childId: 1, topicId: 7 }]);
  });

  it('désactive Démarrer si la poupée est hors ligne', () => {
    const { startBtn } = setup({ children: [child], topics: [topic(1, true)], status: status({ online: false }) });
    expect(startBtn()?.disabled).toBe(true);
  });

  it('désactive Démarrer et affiche l’enfant et la leçon si une session est en cours', () => {
    const session = { id: 3, child_id: 1, child_name: 'Test', topic_id: 1, topic_title: 'Leçon 1', question_number: 2 };
    const { el, startBtn } = setup({ children: [child], topics: [topic(1, true)], status: status({ busy: true, session }) });
    expect(startBtn()?.disabled).toBe(true);
    expect(el.textContent).toContain('Test — Leçon 1');
    expect(el.textContent).toContain('Arrêter');
  });

  it('affiche un message s’il n’y a aucun enfant', () => {
    const { el } = setup({ children: [], topics: [], status: status() });
    expect(el.textContent).toContain('Aucun enfant enregistré');
  });
});

@Component({
  imports: [StatusHighlight],
  template: `<span [appStatusHighlight]="state()">x</span>`,
})
class Host {
  state = signal<'online' | 'busy' | 'offline'>('online');
}

describe('StatusHighlight', () => {
  it('change la couleur selon l’état', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const span = fixture.nativeElement.querySelector('span') as HTMLElement;
    expect(span.className).toContain('badge-ok');
    fixture.componentInstance.state.set('offline');
    fixture.detectChanges();
    expect(span.className).toContain('badge-off');
  });
});
