import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { environment } from '../../../../environments/environment';
import { Parent } from '../../../core/models/api.models';
import { ProfileService } from '../../../core/services/profile.service';
import { ToastService } from '../../../core/services/toast.service';
import { DollNameDialog } from './doll-name-dialog';

const url = `${environment.apiUrl}/me/doll-name`;
const me: Parent = { id: 1, email: 'a@b.c', name: null, phone: null, avatar: null, created_at: null, doll_name: null, doll_name_asked: false };

describe('DollNameDialog', () => {
  let ctrl: HttpTestingController;

  function setup() {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    ctrl = TestBed.inject(HttpTestingController);
    TestBed.inject(ProfileService).profile.set(me);
    const fixture = TestBed.createComponent(DollNameDialog);
    let closes = 0;
    fixture.componentInstance.closed.subscribe(() => closes++);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const type = (value: string) => {
      const input = el.querySelector<HTMLInputElement>('#doll-name')!;
      input.value = value;
      input.dispatchEvent(new Event('input'));
    };
    const button = (label: string) => [...el.querySelectorAll<HTMLButtonElement>('button')].find(b => b.textContent?.trim() === label)!;
    return { fixture, el, type, button, closes: () => closes };
  }
  afterEach(() => ctrl.verify());

  it('« Valider » envoie le nom, affiche un message et ferme la fenêtre', () => {
    const { fixture, el, type, button, closes } = setup();
    expect(el.textContent).toContain('Bienvenue sur Smart Doll !');
    expect(el.textContent).toContain('Donnez-lui un nom');
    type('  Luna ');
    el.querySelector('form')!.dispatchEvent(new Event('submit'));
    const req = ctrl.expectOne(url);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ name: 'Luna' });
    req.flush({ ...me, doll_name: 'Luna', doll_name_asked: true });
    fixture.detectChanges();
    expect(TestBed.inject(ProfileService).dollName()).toBe('Luna');
    expect(TestBed.inject(ToastService).toasts().at(-1)?.text).toBe('Votre poupée s’appelle Luna !');
    expect(closes()).toBe(1);
    expect(button('Valider')).toBeDefined();
  });

  it('un nom vide ou fait d’espaces est refusé sans requête', () => {
    const { fixture, el, type, closes } = setup();
    el.querySelector('form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
    expect(el.textContent).toContain('Saisissez un nom');
    type('   ');
    el.querySelector('form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
    expect(el.textContent).toContain('Saisissez un nom');
    expect(closes()).toBe(0);
  });

  it('« Plus tard » ferme tout de suite et retient que la question a été posée (nom null)', () => {
    const { fixture, button, closes } = setup();
    button('Plus tard').click();
    expect(closes()).toBe(1);
    const req = ctrl.expectOne(url);
    expect(req.request.body).toEqual({ name: null });
    req.flush({ ...me, doll_name: null, doll_name_asked: true });
    fixture.detectChanges();
    expect(TestBed.inject(ProfileService).dollName()).toBeNull();   // la poupée reste « Smart Doll »
  });

  it('erreur serveur : la fenêtre reste ouverte avec un message', () => {
    const { fixture, el, type, closes } = setup();
    type('Luna');
    el.querySelector('form')!.dispatchEvent(new Event('submit'));
    ctrl.expectOne(url).flush({ detail: 'x' }, { status: 503, statusText: 'Unavailable' });
    fixture.detectChanges();
    expect(el.textContent).toContain('Serveur indisponible.');
    expect(closes()).toBe(0);
  });
});
