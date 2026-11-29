import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, of, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Progress, SessionDetail, SessionSummary } from '../models/api.models';
import { AuthService } from './auth.service';

/** Durée de vie du cache de progression : la progression ne change qu'à la fin d'une leçon. */
const PROGRESS_TTL_MS = 60_000;

/** Historique et progression : /sessions, /sessions/{id}, /children/{id}/progress. */
@Injectable({ providedIn: 'root' })
export class SessionsService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly api = environment.apiUrl;

  private progressCache = new Map<number, { token: string | null; at: number; list: Progress[] }>();

  list(childId: number): Observable<SessionSummary[]> {
    return this.http.get<SessionSummary[]>(`${this.api}/sessions`, { params: new HttpParams().set('child_id', childId) });
  }
  detail(sessionId: number): Observable<SessionDetail> {
    return this.http.get<SessionDetail>(`${this.api}/sessions/${sessionId}`);
  }

  /** Progression toujours rechargée depuis le serveur (et mise en cache). */
  progress(childId: number): Observable<Progress[]> {
    return this.http.get<Progress[]>(`${this.api}/children/${childId}/progress`).pipe(
      tap(list => this.progressCache.set(childId, { token: this.auth.token(), at: Date.now(), list })),
    );
  }

  /** Progression en cache (lié au jeton, valable 60 s) pour éviter les rechargements inutiles. */
  progressCached(childId: number): Observable<Progress[]> {
    const hit = this.progressCache.get(childId);
    const fresh = hit && hit.token === this.auth.token() && Date.now() - hit.at < PROGRESS_TTL_MS;
    return fresh ? of(hit.list) : this.progress(childId);
  }

  /** À appeler quand une leçon vient de se terminer : la progression a changé. */
  invalidateProgress(): void {
    this.progressCache.clear();
  }
}
