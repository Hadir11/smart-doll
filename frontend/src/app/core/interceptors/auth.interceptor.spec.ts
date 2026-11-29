import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { environment } from '../../../environments/environment';
import { AuthService } from '../services/auth.service';
import { authInterceptor } from './auth.interceptor';

describe('authInterceptor', () => {
  let http: HttpClient;
  let ctrl: HttpTestingController;
  let auth: AuthService;

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(withInterceptors([authInterceptor])), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpClient);
    ctrl = TestBed.inject(HttpTestingController);
    auth = TestBed.inject(AuthService);
  });

  afterEach(() => ctrl.verify());

  it('ajoute le jeton Bearer aux requêtes de l’API', () => {
    auth.register('a@b.c', 'x').subscribe();
    ctrl.expectOne(`${environment.apiUrl}/auth/register`).flush({ token: 'abc' });

    http.get(`${environment.apiUrl}/children`).subscribe();
    const req = ctrl.expectOne(`${environment.apiUrl}/children`);
    expect(req.request.headers.get('Authorization')).toBe('Bearer abc');
    req.flush([]);
  });

  it('n’ajoute pas de jeton sur /auth/login', () => {
    http.post(`${environment.apiUrl}/auth/login`, {}).subscribe();
    const req = ctrl.expectOne(`${environment.apiUrl}/auth/login`);
    expect(req.request.headers.has('Authorization')).toBe(false);
    req.flush({ token: 't' });
  });

  it('sur 401 hors /auth/, vide le jeton et redirige vers /login', () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    auth.register('a@b.c', 'x').subscribe();
    ctrl.expectOne(`${environment.apiUrl}/auth/register`).flush({ token: 'abc' });

    http.get(`${environment.apiUrl}/topics`).subscribe({ error: () => undefined });
    ctrl.expectOne(`${environment.apiUrl}/topics`).flush({ detail: 'x' }, { status: 401, statusText: 'Unauthorized' });

    expect(auth.token()).toBeNull();
    expect(navigate).toHaveBeenCalledWith(['/login']);
  });

  it('ne déconnecte pas sur un 401 de /auth/login (mauvais identifiants)', () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    http.post(`${environment.apiUrl}/auth/login`, {}).subscribe({ error: () => undefined });
    ctrl.expectOne(`${environment.apiUrl}/auth/login`).flush({ detail: 'x' }, { status: 401, statusText: 'Unauthorized' });
    expect(navigate).not.toHaveBeenCalled();
  });
});
