import { Component, viewChild } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Modal } from './modal';

@Component({
  imports: [Modal],
  template: `
    <app-modal #m title="Test" [confirmClose]="confirm" (closed)="closes = closes + 1">
      <button type="button" class="cancel" (click)="m.requestClose()">Annuler</button>
    </app-modal>`,
})
class Host {
  confirm = true;
  closes = 0;
  readonly modal = viewChild.required(Modal);
}

describe('Modal', () => {
  function setup(confirm = true) {
    TestBed.configureTestingModule({ imports: [Host] });
    const fixture = TestBed.createComponent(Host);
    fixture.componentInstance.confirm = confirm;
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const host = fixture.componentInstance;
    const click = (sel: string) => { el.querySelector<HTMLElement>(sel)!.click(); fixture.detectChanges(); };
    const confirmButtons = () => [...el.querySelectorAll<HTMLButtonElement>('app-confirm-dialog button')];
    return { fixture, el, host, click, confirmButtons };
  }

  it('un clic à côté du formulaire (sur le fond) ne ferme pas la fenêtre', () => {
    const { el, host, fixture } = setup();
    el.querySelector<HTMLElement>('.modal-backdrop')!.click();
    fixture.detectChanges();
    expect(host.closes).toBe(0);
    expect(el.querySelector('app-confirm-dialog')).toBeNull();
  });

  it('« Annuler » demande confirmation ; « Continuer la saisie » garde le formulaire', () => {
    const { el, host, click, confirmButtons } = setup();
    click('.cancel');
    expect(el.querySelector('app-confirm-dialog')?.textContent).toContain('Annuler la saisie ?');
    expect(host.closes).toBe(0);
    confirmButtons()[0].click();   // Continuer la saisie
    TestBed.tick();
    expect(host.closes).toBe(0);
    expect(el.querySelector('app-confirm-dialog')).toBeNull();
    expect(el.querySelector('.cancel')).not.toBeNull();
  });

  it('« Oui, annuler » ferme réellement la fenêtre', () => {
    const { host, click, confirmButtons, fixture } = setup();
    click('.cancel');
    confirmButtons()[1].click();
    fixture.detectChanges();
    expect(host.closes).toBe(1);
  });

  it('la croix demande aussi confirmation', () => {
    const { el, host, click } = setup();
    click('button[aria-label="Fermer"]');
    expect(el.querySelector('app-confirm-dialog')).not.toBeNull();
    expect(host.closes).toBe(0);
  });

  it('Échap ouvre la confirmation, puis Échap la referme sans fermer la fenêtre', () => {
    const { el, host, fixture } = setup();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();
    expect(el.querySelector('app-confirm-dialog')).not.toBeNull();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();
    expect(el.querySelector('app-confirm-dialog')).toBeNull();
    expect(host.closes).toBe(0);
  });

  it('sans confirmClose, « Annuler » ferme directement', () => {
    const { host, click } = setup(false);
    click('.cancel');
    expect(host.closes).toBe(1);
  });
});
