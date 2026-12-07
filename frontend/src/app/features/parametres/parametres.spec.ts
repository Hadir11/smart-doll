import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { FormControl, FormGroup } from '@angular/forms';
import { environment } from '../../../environments/environment';
import { Parent } from '../../core/models/api.models';
import { AuthService } from '../../core/services/auth.service';
import { ProfileService } from '../../core/services/profile.service';
import { ToastService } from '../../core/services/toast.service';
import { Parametres, newPasswordsMatch, phoneValid } from './parametres';

const url = `${environment.apiUrl}/me`;
const me: Parent = { id: 1, email: 'salma@smartdoll.com', name: 'Salma', phone: '+216 20 123 456', avatar: null, created_at: '2026-11-27T20:44:42+00:00', doll_name: null, doll_name_asked: true };

describe('validateurs', () => {
  it('phoneValid : vide accepté ; 6 à 15 chiffres ; pas de lettres', () => {
    const ok = (v: string) => phoneValid(new FormControl(v));
    expect(ok('')).toBeNull();
    expect(ok('+216 20 123 456')).toBeNull();
    expect(ok('(71) 123-456')).toBeNull();
    expect(ok('12345')).toEqual({ phone: true });
    expect(ok('1234567890123456')).toEqual({ phone: true });
    expect(ok('20 12x 456')).toEqual({ phone: true });
  });
  it('newPasswordsMatch', () => {
    const g = (a: string, b: string) => new FormGroup({ newPassword: new FormControl(a), confirm: new FormControl(b) });
    expect(newPasswordsMatch(g('abcdef', 'abcdef'))).toBeNull();
    expect(newPasswordsMatch(g('abcdef', 'abcdeg'))).toEqual({ mismatch: true });
  });
});

describe('Parametres', () => {
  let ctrl: HttpTestingController;

  function setup() {
    sessionStorage.clear();
    TestBed.configureTestingModule({ imports: [Parametres], providers: [provideHttpClient(), provideHttpClientTesting()] });
    ctrl = TestBed.inject(HttpTestingController);
    TestBed.inject(AuthService).login('a@b.c', 'pw').subscribe();
    ctrl.expectOne(`${environment.apiUrl}/auth/login`).flush({ token: 'tok' });
    const fixture = TestBed.createComponent(Parametres);
    fixture.detectChanges();
    ctrl.expectOne(url).flush(me);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const toasts = TestBed.inject(ToastService);
    const type = (id: string, value: string) => {
      const input = el.querySelector<HTMLInputElement>('#' + id)!;
      input.value = value;
      input.dispatchEvent(new Event('input'));
    };
    const submit = (formIndex: number) => {
      el.querySelectorAll('form')[formIndex].dispatchEvent(new Event('submit'));
      fixture.detectChanges();
    };
    return { fixture, el, type, submit, toasts };
  }
  afterEach(() => ctrl.verify());

  it('les champs sont remplis avec le profil et la date d’inscription est affichée', () => {
    const { el } = setup();
    expect(el.querySelector<HTMLInputElement>('#p-name')!.value).toBe('Salma');
    expect(el.querySelector<HTMLInputElement>('#p-phone')!.value).toBe('+216 20 123 456');
    expect(el.querySelector<HTMLInputElement>('#e-email')!.value).toBe('salma@smartdoll.com');
    expect(el.textContent).toContain('Membre depuis le 27 novembre 2026');
  });

  it('profil : téléphone invalide → message, aucune requête ; valide → PUT /me', () => {
    const { el, type, submit, fixture, toasts } = setup();
    type('p-phone', '12');
    submit(0);
    expect(el.textContent).toContain('Numéro invalide');

    type('p-name', '  Salma B.  ');
    type('p-phone', '');
    submit(0);
    const req = ctrl.expectOne(url);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ name: 'Salma B.', phone: null });
    req.flush({ ...me, name: 'Salma B.', phone: null });
    fixture.detectChanges();
    expect(toasts.toasts().at(-1)?.text).toBe('Profil enregistré.');
  });

  it('e-mail : le mot de passe actuel est obligatoire ; mauvais mot de passe → message clair, sans déconnexion', () => {
    const { el, type, submit, fixture } = setup();
    type('e-email', 'new@smartdoll.com');
    submit(2);
    expect(el.textContent).toContain('Saisissez votre mot de passe actuel.');

    type('e-password', 'wrong');
    submit(2);
    ctrl.expectOne(`${url}/email`).flush({ detail: 'Wrong current password' }, { status: 400, statusText: 'Bad Request' });
    fixture.detectChanges();
    expect(el.textContent).toContain('Le mot de passe actuel est incorrect.');
    expect(TestBed.inject(AuthService).token()).toBe('tok');   // pas déconnecté
  });

  it('e-mail déjà utilisé → 409 expliqué', () => {
    const { el, type, submit, fixture } = setup();
    type('e-email', 'other@smartdoll.com');
    type('e-password', 'pw');
    submit(2);
    ctrl.expectOne(`${url}/email`).flush({ detail: 'Email already registered' }, { status: 409, statusText: 'Conflict' });
    fixture.detectChanges();
    expect(el.textContent).toContain('Cette adresse e-mail est déjà utilisée.');
  });

  it('mot de passe : trop court ou confirmation différente → refusé ; sinon PUT puis champs vidés', () => {
    const { el, type, submit, fixture, toasts } = setup();
    type('pw-current', 'old');
    type('pw-new', '123');
    type('pw-confirm', '123');
    submit(3);
    expect(el.textContent).toContain('Au moins 6 caractères.');

    type('pw-new', 'brandnew');
    type('pw-confirm', 'brandnex');
    submit(3);
    expect(el.textContent).toContain('Les deux mots de passe ne sont pas identiques.');

    type('pw-confirm', 'brandnew');
    submit(3);
    const req = ctrl.expectOne(`${url}/password`);
    expect(req.request.body).toEqual({ current_password: 'old', new_password: 'brandnew' });
    req.flush({ changed: true });
    fixture.detectChanges();
    expect(el.querySelector<HTMLInputElement>('#pw-new')!.value).toBe('');
    expect(toasts.toasts().at(-1)?.text).toBe('Mot de passe modifié.');
  });

  it('poupée : un nom est enregistré (PUT /me/doll-name) ; vide revient à « Smart Doll »', () => {
    const { el, type, submit, fixture, toasts } = setup();
    expect(el.querySelector<HTMLInputElement>('#d-name')!.value).toBe('');
    expect(el.textContent).not.toContain('Retirer le nom');

    type('d-name', '  Luna ');
    submit(1);
    const req = ctrl.expectOne(`${url}/doll-name`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ name: 'Luna' });
    req.flush({ ...me, doll_name: 'Luna' });
    fixture.detectChanges();
    expect(toasts.toasts().at(-1)?.text).toBe('Votre poupée s’appelle Luna !');
    expect(el.querySelector<HTMLInputElement>('#d-name')!.value).toBe('Luna');

    type('d-name', '');
    submit(1);
    const clear = ctrl.expectOne(`${url}/doll-name`);
    expect(clear.request.body).toEqual({ name: null });
    clear.flush({ ...me, doll_name: null });
    fixture.detectChanges();
    expect(el.textContent).not.toContain('Retirer le nom');
  });

  it('poupée : « Retirer le nom » n’apparaît que s’il y a un nom', () => {
    const { el, fixture } = setup();
    TestBed.inject(ProfileService).profile.set({ ...me, doll_name: 'Luna' });
    fixture.detectChanges();
    const btn = [...el.querySelectorAll<HTMLButtonElement>('button')].find(b => b.textContent?.includes('Retirer le nom'))!;
    btn.click();
    expect(ctrl.expectOne(`${url}/doll-name`).request.body).toEqual({ name: null });
  });

  it('la case « Afficher les mots de passe » change le type des champs', () => {
    const { el, fixture } = setup();
    expect(el.querySelector<HTMLInputElement>('#pw-new')!.type).toBe('password');
    el.querySelector<HTMLInputElement>('input[type="checkbox"]')!.click();
    fixture.detectChanges();
    expect(el.querySelector<HTMLInputElement>('#pw-new')!.type).toBe('text');
  });

  it('« Retirer la photo » n’apparaît que s’il y a une photo, et envoie avatar: null', () => {
    const { el, fixture } = setup();
    const remove = () => [...el.querySelectorAll('button')].find(b => b.textContent?.includes('Retirer la photo'));
    expect(remove()).toBeUndefined();
    TestBed.inject(ProfileService).profile.set({ ...me, avatar: 'data:image/jpeg;base64,AAAA' });
    fixture.detectChanges();
    remove()!.click();
    const req = ctrl.expectOne(`${url}/avatar`);
    expect(req.request.body).toEqual({ avatar: null });
    req.flush(me);
  });
});
