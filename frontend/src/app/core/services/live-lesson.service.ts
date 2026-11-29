import { DOCUMENT } from '@angular/common';
import { Injectable, OnDestroy, inject, signal } from '@angular/core';
import { NEVER, Subject, Subscription, catchError, fromEvent, map, merge, of, startWith, switchMap, timer } from 'rxjs';
import { DollStatus, SessionDetail } from '../models/api.models';
import { errorMessage } from '../utils/api-error';
import { DollService } from './doll.service';
import { SessionsService } from './sessions.service';

/** Intervalle entre deux interrogations du serveur (le backend n'a pas de push). */
export const POLL_MS = 2500;
/** Après un « start », la session est créée un peu plus tard côté serveur : on attend au plus ce délai. */
const START_GRACE_MS = 20000;

/**
 * Suivi en direct de la poupée par polling : /status puis /sessions/{id} toutes les 2,5 s.
 * - Un seul polling à la fois ; `switchMap` annule la requête précédente si elle n'est pas finie.
 * - Le polling est en pause quand l'onglet est caché et reprend tout de suite au retour.
 * - La leçon est terminée quand `status.session` redevient null APRÈS avoir été vue.
 * - Fourni au niveau du composant (providers) : il est détruit avec lui et le polling s'arrête (ngOnDestroy).
 */
@Injectable()
export class LiveLessonService implements OnDestroy {
  private readonly doll = inject(DollService);
  private readonly sessions = inject(SessionsService);
  private readonly document = inject(DOCUMENT);

  readonly status = signal<DollStatus | null>(null);
  readonly statusError = signal('');
  /** Conversation et tentatives de la leçon en cours. */
  readonly live = signal<SessionDetail | null>(null);
  /** Résultat final de la dernière leçon terminée pendant que la page était ouverte. */
  readonly result = signal<SessionDetail | null>(null);
  /** Vrai entre un « start » réussi et l'apparition de la session dans /status. */
  readonly starting = signal(false);
  /** Incrémenté à la fin d'une leçon : les pages en profitent pour recharger leurs statistiques. */
  readonly lessonsFinished = signal(0);

  private startedAt = 0;
  private watchedId: number | null = null;
  private sub: Subscription | null = null;
  private readonly kick$ = new Subject<void>();

  /** Lance le polling (sans effet s'il tourne déjà). */
  begin(): void {
    if (this.sub) return;
    // Un tour toutes les 2,5 s tant que l'onglet est visible ; rien quand il est caché.
    const visibleTimer$ = fromEvent(this.document, 'visibilitychange').pipe(
      startWith(null),
      switchMap(() => (this.document.visibilityState === 'hidden' ? NEVER : timer(0, POLL_MS))),
    );
    this.sub = merge(visibleTimer$, this.kick$).pipe(
      switchMap(() => this.poll()),
    ).subscribe(({ status, detail }) => this.apply(status, detail));
  }

  /** Interroge le serveur tout de suite (bouton « Réessayer »). */
  refresh(): void {
    this.kick$.next();
  }

  /** Appelé après un POST /start réussi. */
  markStarting(): void {
    this.starting.set(true);
    this.startedAt = Date.now();
    this.result.set(null);
  }

  clearResult(): void {
    this.result.set(null);
  }

  ngOnDestroy(): void {
    this.sub?.unsubscribe();
    this.sub = null;
  }

  /** Un tour de polling : l'état, puis la conversation si une leçon est en cours. */
  private poll() {
    return this.doll.status().pipe(
      switchMap(status =>
        status.session
          ? this.sessions.detail(status.session.id).pipe(
              map(detail => ({ status, detail })),
              catchError(() => of({ status, detail: null as SessionDetail | null })))
          : of({ status, detail: null as SessionDetail | null })),
      catchError(err => {
        this.statusError.set(errorMessage(err, { 404: 'Ajoutez d’abord un enfant pour suivre la poupée.' }));
        return of({ status: null as DollStatus | null, detail: null as SessionDetail | null });
      }),
    );
  }

  private apply(status: DollStatus | null, detail: SessionDetail | null): void {
    if (!status) return;
    this.statusError.set('');
    this.status.set(status);

    if (status.session) {
      this.watchedId = status.session.id;
      this.starting.set(false);
      if (detail) this.live.set(detail);
      return;
    }

    if (this.starting() && Date.now() - this.startedAt > START_GRACE_MS) this.starting.set(false);

    // session null après en avoir vu une : la leçon est finie, on charge le résultat final
    if (this.watchedId !== null) {
      const id = this.watchedId;
      this.watchedId = null;
      this.live.set(null);
      this.sessions.invalidateProgress();
      this.sessions.detail(id).subscribe({
        next: d => {
          this.result.set(d);
          this.lessonsFinished.update(n => n + 1);
        },
        error: () => {
          this.result.set(null);
          this.lessonsFinished.update(n => n + 1);
        },
      });
    }
  }
}
