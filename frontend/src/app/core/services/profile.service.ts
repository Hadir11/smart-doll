import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, finalize, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Parent } from '../models/api.models';
import { errorMessage } from '../utils/api-error';
import { AuthService } from './auth.service';

/** Ce que le parent peut modifier dans son profil (une valeur vide efface le champ). */
export interface ProfileInput {
  name: string | null;
  phone: string | null;
}

/**
 * Compte du parent connecté : GET/PUT /me, PUT /me/email, /me/password et /me/avatar.
 * Le profil est gardé dans un signal partagé (l'en-tête et la page Paramètres se mettent à jour ensemble).
 * Il est lié au jeton : un autre compte ne voit jamais le profil du précédent.
 */
@Injectable({ providedIn: 'root' })
export class ProfileService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly url = `${environment.apiUrl}/me`;
  private loadedFor: string | null = null;

  readonly profile = signal<Parent | null>(null);
  readonly loading = signal(false);
  readonly error = signal('');

  /** Charge le profil s'il ne l'est pas déjà pour ce compte (`force` : toujours recharger, pour « Réessayer »). */
  load(force = false): void {
    const token = this.auth.token();
    if (!token || (!force && this.profile() && this.loadedFor === token)) return;
    this.loading.set(true);
    this.error.set('');
    this.http.get<Parent>(this.url).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: p => {
        if (this.auth.token() !== token) return;   // déconnexion ou autre compte entre-temps
        this.loadedFor = token;
        this.profile.set(p);
      },
      error: err => this.error.set(errorMessage(err)),
    });
  }

  updateProfile(body: ProfileInput): Observable<Parent> {
    return this.http.put<Parent>(this.url, body).pipe(tap(p => this.profile.set(p)));
  }

  /** Changer l'e-mail demande le mot de passe actuel. */
  changeEmail(email: string, currentPassword: string): Observable<Parent> {
    return this.http.put<Parent>(`${this.url}/email`, { email, current_password: currentPassword }).pipe(tap(p => this.profile.set(p)));
  }

  changePassword(currentPassword: string, newPassword: string): Observable<{ changed: boolean }> {
    return this.http.put<{ changed: boolean }>(`${this.url}/password`, { current_password: currentPassword, new_password: newPassword });
  }

  /** Image JPEG en « data URL » (voir shrinkToSquareJpeg), ou null pour retirer l'avatar. */
  setAvatar(avatar: string | null): Observable<Parent> {
    return this.http.put<Parent>(`${this.url}/avatar`, { avatar }).pipe(tap(p => this.profile.set(p)));
  }

  /** À appeler à la déconnexion. */
  clear(): void {
    this.profile.set(null);
    this.loadedFor = null;
    this.error.set('');
  }
}
