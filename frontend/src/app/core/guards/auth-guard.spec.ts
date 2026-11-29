import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree, provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { authGuard } from './auth-guard';
import { AuthService } from '../services/auth.service';

/** Fabrique un faux JWT (seule la partie « exp » nous intéresse). */
function fakeJwt(expSeconds: number): string {
  return `h.${btoa(JSON.stringify({ sub: '1', exp: expSeconds }))}.s`;
}

describe('authGuard', () => {
  const run = () => TestBed.runInInjectionContext(() => authGuard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot));

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] });
  });

  it('redirige vers /login sans jeton', () => {
    const result = run();
    expect(result instanceof UrlTree).toBe(true);
    expect(TestBed.inject(Router).serializeUrl(result as UrlTree)).toBe('/login');
  });

  it('laisse passer avec un jeton valide', () => {
    sessionStorage.setItem('smartdoll.token', fakeJwt(Math.floor(Date.now() / 1000) + 3600));
    expect(run()).toBe(true);
  });

  it('refuse un jeton expiré', () => {
    sessionStorage.setItem('smartdoll.token', fakeJwt(Math.floor(Date.now() / 1000) - 10));
    expect(run() instanceof UrlTree).toBe(true);
    expect(TestBed.inject(AuthService).token()).toBeNull();
  });
});
