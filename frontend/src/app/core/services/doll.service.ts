import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { DollStatus } from '../models/api.models';

/** Contrôle de la poupée : état, démarrage et arrêt d'une leçon (l'identifiant vient de l'environnement). */
@Injectable({ providedIn: 'root' })
export class DollService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiUrl}/doll/${environment.dollId}`;

  status(): Observable<DollStatus> {
    return this.http.get<DollStatus>(`${this.base}/status`);
  }
  start(childId: number, topicId: number): Observable<{ started: boolean }> {
    return this.http.post<{ started: boolean }>(`${this.base}/start`, { child_id: childId, topic_id: topicId });
  }
  stop(): Observable<{ stopped: boolean }> {
    return this.http.post<{ stopped: boolean }>(`${this.base}/stop`, {});
  }
}
