import { TestBed } from '@angular/core/testing';
import { Child } from '../../../core/models/api.models';
import { ChildPicker } from './child-picker';

const kids: Child[] = [
  { id: 1, parent_id: 1, name: 'Baya', age: 4, doll_id: 'doll1' },
  { id: 2, parent_id: 1, name: 'Youssef', age: 8, doll_id: 'doll1' },
  { id: 3, parent_id: 1, name: 'Lina', age: null, doll_id: 'doll1' },
];

describe('ChildPicker', () => {
  function setup(multiple: boolean, selected: number[]) {
    TestBed.configureTestingModule({ imports: [ChildPicker] });
    const fixture = TestBed.createComponent(ChildPicker);
    fixture.componentRef.setInput('children', kids);
    fixture.componentRef.setInput('multiple', multiple);
    fixture.componentRef.setInput('selected', selected);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const cards = () => [...el.querySelectorAll<HTMLButtonElement>('[aria-checked]')];
    const checked = () => cards().filter(b => b.getAttribute('aria-checked') === 'true').map(b => b.textContent?.trim().split(/\s+/)[1] ?? '');
    const click = (i: number) => { cards()[i].click(); fixture.detectChanges(); };
    return { fixture, el, cards, checked, click, value: () => fixture.componentInstance.selected() };
  }

  it('mode simple : un seul enfant à la fois (boutons radio)', () => {
    const { cards, click, value } = setup(false, [1]);
    expect(cards()[0].getAttribute('role')).toBe('radio');
    click(1);
    expect(value()).toEqual([2]);
    click(2);
    expect(value()).toEqual([3]);
  });

  it('mode multiple : coche et décoche plusieurs enfants (cases à cocher)', () => {
    const { cards, click, value } = setup(true, [1]);
    expect(cards()[0].getAttribute('role')).toBe('checkbox');
    click(1);
    expect(value()).toEqual([1, 2]);
    click(0);
    expect(value()).toEqual([2]);
  });

  it('mode multiple : « Tous les enfants » sélectionne tout, puis désélectionne tout', () => {
    const { el, fixture, value } = setup(true, [1]);
    const toggle = () => [...el.querySelectorAll('button')].find(b => /Tous les enfants|Tout désélectionner/.test(b.textContent ?? ''))!;
    toggle().click(); fixture.detectChanges();
    expect(value()).toEqual([1, 2, 3]);
    expect(toggle().textContent).toContain('Tout désélectionner');
    toggle().click(); fixture.detectChanges();
    expect(value()).toEqual([]);
  });

  it('mode simple : pas de bouton « Tous les enfants »', () => {
    const { el } = setup(false, [1]);
    expect(el.textContent).not.toContain('Tous les enfants');
  });
});
