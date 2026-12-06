import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, concatMap, from, of, tap, toArray } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Topic, TopicInput } from '../models/api.models';
import { AuthService } from './auth.service';
import { SessionsService } from './sessions.service';

/**
 * Leçons (chacune appartient à un enfant) : GET/POST /topics, PUT/DELETE /topics/{id}.
 * `cached()` évite de recharger la liste à chaque visite du dashboard. Le cache est lié au jeton
 * (un autre compte ne voit jamais les données du précédent) et invalidé après toute modification.
 */
@Injectable({ providedIn: 'root' })
export class TopicsService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly sessions = inject(SessionsService);
  private readonly url = `${environment.apiUrl}/topics`;

  private cache: { token: string | null; list: Topic[] } | null = null;

  /** Liste toujours rechargée depuis le serveur (et mise en cache). */
  list(): Observable<Topic[]> {
    return this.http.get<Topic[]>(this.url).pipe(tap(list => (this.cache = { token: this.auth.token(), list })));
  }

  /** Liste en cache si elle existe pour le compte connecté, sinon rechargée. */
  cached(): Observable<Topic[]> {
    return this.cache && this.cache.token === this.auth.token() ? of(this.cache.list) : this.list();
  }

  add(body: TopicInput): Observable<Topic> {
    return this.http.post<Topic>(this.url, body).pipe(tap(() => this.invalidate()));
  }
  /** Crée la même leçon pour chaque enfant (une leçon par enfant), l'une après l'autre. S'arrête à la première erreur. */
  addForChildren(body: TopicInput, childIds: number[]): Observable<Topic[]> {
    return from(childIds).pipe(concatMap(child_id => this.add({ ...body, child_id })), toArray());
  }
  update(id: number, body: TopicInput): Observable<Topic> {
    return this.http.put<Topic>(`${this.url}/${id}`, body).pipe(tap(() => this.invalidate()));
  }
  remove(id: number): Observable<{ deleted: boolean }> {
    return this.http.delete<{ deleted: boolean }>(`${this.url}/${id}`).pipe(tap(() => this.invalidate()));
  }

  invalidate(): void {
    this.cache = null;
    this.sessions.invalidateProgress();   // la progression liste les leçons de l'enfant
  }
}
