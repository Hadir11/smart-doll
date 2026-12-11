import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Child, ChildInput } from '../models/api.models';

/** Enfants du parent connecté : GET/POST /children, PUT /children/{id} (pas de suppression côté backend). */
@Injectable({ providedIn: 'root' })
export class ChildrenService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/children`;

  list(): Observable<Child[]> {
    return this.http.get<Child[]>(this.url);
  }
  add(body: ChildInput): Observable<Child> {
    return this.http.post<Child>(this.url, body);
  }
  update(id: number, body: ChildInput): Observable<Child> {
    return this.http.put<Child>(`${this.url}/${id}`, body);
  }
  remove(id: number): Observable<void> {
  return this.http.delete<void>(`${this.url}/${id}`);
}
}
