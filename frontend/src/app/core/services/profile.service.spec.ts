import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { environment } from '../../../environments/environment';
import { Parent } from '../models/api.models';
import { AuthService } from './auth.service';
import { ProfileService } from './profile.service';

const url = `${environment.apiUrl}/me`;
const me: Parent = { id: 1, email: 'salma@smartdoll.com', name: null, phone: null, avatar: null, created_at: '2026-11-27T20:44:42+00:00', doll_name: null, doll_name_asked: true };

describe('ProfileService', () => {
  let ctrl: HttpTestingController;
  let auth: AuthService;
  let api: ProfileService;

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    ctrl = TestBed.inject(HttpTestingController);
    auth = TestBed.inject(AuthService);
    api = TestBed.inject(ProfileService);
    auth.login('a@b.c', 'pw').subscribe();
    ctrl.expectOne(`${environment.apiUrl}/auth/login`).flush({ token: 'tok1' });
  });
  afterEach(() => ctrl.verify());

  it('load : GET /me une seule fois par compte', () => {
    api.load();
    ctrl.expectOne(url).flush(me);
    expect(api.profile()).toEqual(me);
    api.load();   // déjà chargé : aucune requête (verify() le contrôle)
    api.load(true);
    ctrl.expectOne(url).flush({ ...me, name: 'Salma' });
    expect(api.profile()?.name).toBe('Salma');
  });

  it('load ne fait rien sans jeton', () => {
    auth.logout();
    api.load();
    ctrl.expectNone(url);
  });

  it('une réponse qui arrive après la déconnexion est ignorée', () => {
    api.load();
    auth.logout();
    ctrl.expectOne(url).flush(me);
    expect(api.profile()).toBeNull();
  });

  it('un autre compte recharge le profil au lieu de réutiliser celui du précédent', () => {
    api.load();
    ctrl.expectOne(url).flush(me);
    auth.login('x@y.z', 'pw').subscribe();
    ctrl.expectOne(`${environment.apiUrl}/auth/login`).flush({ token: 'tok2' });
    api.load();
    ctrl.expectOne(url).flush({ ...me, id: 2, email: 'x@y.z' });
    expect(api.profile()?.id).toBe(2);
  });

  it('updateProfile : PUT /me, le signal est mis à jour', () => {
    api.updateProfile({ name: 'Salma', phone: '+216 20 123 456' }).subscribe();
    const req = ctrl.expectOne(url);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ name: 'Salma', phone: '+216 20 123 456' });
    req.flush({ ...me, name: 'Salma', phone: '+216 20 123 456' });
    expect(api.profile()?.phone).toBe('+216 20 123 456');
  });

  it('changeEmail envoie le mot de passe actuel ; changePassword aussi', () => {
    api.changeEmail('new@x.com', 'pw').subscribe();
    const e = ctrl.expectOne(`${url}/email`);
    expect(e.request.method).toBe('PUT');
    expect(e.request.body).toEqual({ email: 'new@x.com', current_password: 'pw' });
    e.flush({ ...me, email: 'new@x.com' });
    expect(api.profile()?.email).toBe('new@x.com');

    api.changePassword('old', 'brandnew').subscribe();
    const p = ctrl.expectOne(`${url}/password`);
    expect(p.request.body).toEqual({ current_password: 'old', new_password: 'brandnew' });
    p.flush({ changed: true });
  });

  it('setDollName : PUT /me/doll-name ; dollName vaut null sans nom (affichage « Smart Doll »)', () => {
    api.profile.set(me);
    expect(api.dollName()).toBeNull();
    api.setDollName('Luna').subscribe();
    const set = ctrl.expectOne(`${url}/doll-name`);
    expect(set.request.method).toBe('PUT');
    expect(set.request.body).toEqual({ name: 'Luna' });
    set.flush({ ...me, doll_name: 'Luna', doll_name_asked: true });
    expect(api.dollName()).toBe('Luna');

    api.setDollName(null).subscribe();
    const clear = ctrl.expectOne(`${url}/doll-name`);
    expect(clear.request.body).toEqual({ name: null });
    clear.flush({ ...me, doll_name: null, doll_name_asked: true });
    expect(api.dollName()).toBeNull();
  });

  it('setAvatar : image ou null pour la retirer ; clear oublie le profil', () => {
    api.setAvatar('data:image/jpeg;base64,AAAA').subscribe();
    const set = ctrl.expectOne(`${url}/avatar`);
    expect(set.request.body).toEqual({ avatar: 'data:image/jpeg;base64,AAAA' });
    set.flush({ ...me, avatar: 'data:image/jpeg;base64,AAAA' });
    api.setAvatar(null).subscribe();
    const del = ctrl.expectOne(`${url}/avatar`);
    expect(del.request.body).toEqual({ avatar: null });
    del.flush(me);
    expect(api.profile()?.avatar).toBeNull();
    api.clear();
    expect(api.profile()).toBeNull();
  });
});
