import { Injectable, PLATFORM_ID, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { TokenResponse } from '../models/api.models';

const TOKEN_KEY = 'smartdoll.token';

/** Lit la date d'expiration (en secondes) dans la partie publique du JWT. */
function expiryOf(token: string): number | null {
  try {
    const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const data = JSON.parse(atob(payload));
    return typeof data.exp === 'number' ? data.exp : null;
  } catch {
    return null;
  }
}

/**
 * Authentification : le jeton JWT est gardé dans sessionStorage (jamais dans une URL ni dans les logs).
 * sessionStorage n'existe pas côté serveur (SSR) : tous les accès sont protégés.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly _token = signal<string | null>(this.read());

  readonly token = this._token.asReadonly();

  /** Vrai si un jeton existe et n'est pas expiré. */
  isLoggedIn(): boolean {
    const token = this._token();
    if (!token) return false;
    const exp = expiryOf(token);
    if (exp !== null && exp * 1000 <= Date.now()) {
      this.logout();
      return false;
    }
    return true;
  }

  login(email: string, password: string): Observable<TokenResponse> {
    return this.http
      .post<TokenResponse>(`${environment.apiUrl}/auth/login`, { email, password })
      .pipe(tap(r => this.store(r.token)));
  }

  register(email: string, password: string): Observable<TokenResponse> {
    return this.http
      .post<TokenResponse>(`${environment.apiUrl}/auth/register`, { email, password })
      .pipe(tap(r => this.store(r.token)));
  }

  logout(): void {
    this._token.set(null);
    if (!this.isBrowser) return;
    try {
      sessionStorage.removeItem(TOKEN_KEY);
    } catch {
      // stockage inaccessible : le jeton en mémoire est déjà effacé
    }
  }

  private store(token: string): void {
    this._token.set(token);
    if (!this.isBrowser) return;
    try {
      sessionStorage.setItem(TOKEN_KEY, token);
    } catch {
      // le jeton reste en mémoire jusqu'au rechargement de la page
    }
  }

  private read(): string | null {
    if (!this.isBrowser) return null;
    try {
      return sessionStorage.getItem(TOKEN_KEY);
    } catch {
      return null;
    }
  }
}
