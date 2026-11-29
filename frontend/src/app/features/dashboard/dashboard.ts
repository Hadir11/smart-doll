import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, effect, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { HttpErrorResponse } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { catchError, finalize, forkJoin, map, of, switchMap } from 'rxjs';
import { Progress, SessionSummary, Topic } from '../../core/models/api.models';
import { DollService } from '../../core/services/doll.service';
import { LiveLessonService } from '../../core/services/live-lesson.service';
import { SelectedChildService } from '../../core/services/selected-child.service';
import { SessionsService } from '../../core/services/sessions.service';
import { ToastService } from '../../core/services/toast.service';
import { TopicsService } from '../../core/services/topics.service';
import { computeStats, sessionsPerWeek } from '../../core/utils/dashboard-stats';
import { errorMessage } from '../../core/utils/api-error';
import { ConfirmDialog } from '../../shared/ui/confirm-dialog/confirm-dialog';
import { EmptyState } from '../../shared/ui/empty-state/empty-state';
import { Skeleton } from '../../shared/ui/skeleton/skeleton';
import { ConversationPanel } from './components/conversation-panel';
import { DollStatusCard } from './components/doll-status-card';
import { LessonBanner } from './components/lesson-banner';
import { LessonLauncher, StartRequest } from './components/lesson-launcher';
import { LessonResult } from './components/lesson-result';
import { RecentSessions } from './components/recent-sessions';
import { StatCard } from './components/stat-card';
import { WeeklyChart } from './components/weekly-chart';
import { WelcomeCard } from './components/welcome-card';

/**
 * Tableau de bord : contrôle de la poupée (Démarrer / Arrêter), direct par polling,
 * puis statistiques de l'enfant choisi (calculées uniquement à partir de /sessions et /progress).
 * Chaque bloc (poupée, leçons, statistiques) a son propre chargement, ses erreurs et son état vide :
 * un bloc qui échoue ne casse pas les autres.
 */
@Component({
  selector: 'app-dashboard',
  imports: [
    ConfirmDialog, ConversationPanel, DollStatusCard, EmptyState, LessonBanner, LessonLauncher, LessonResult,
    RecentSessions, RouterLink, Skeleton, StatCard, WeeklyChart, WelcomeCard,
  ],
  providers: [LiveLessonService],   // une instance par page : le polling s'arrête quand on quitte la page
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './dashboard.html',
})
export class Dashboard implements OnInit {
  private readonly dollApi = inject(DollService);
  private readonly sessionsApi = inject(SessionsService);
  private readonly topicsApi = inject(TopicsService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly selected = inject(SelectedChildService);
  protected readonly live = inject(LiveLessonService);

  // Bloc « leçons »
  protected readonly topics = signal<Topic[]>([]);
  protected readonly topicsError = signal('');

  // Bloc « statistiques »
  protected readonly sessions = signal<SessionSummary[]>([]);
  protected readonly progress = signal<Progress[] | null>(null);
  protected readonly statsLoading = signal(false);
  protected readonly sessionsError = signal('');
  protected readonly progressError = signal('');
  private readonly statsRetry = signal(0);

  // Démarrer / arrêter (protection contre le double-clic)
  protected readonly submitting = signal(false);
  protected readonly stopping = signal(false);
  protected readonly startError = signal('');
  protected readonly startErrorStatus = signal<number | null>(null);
  protected readonly confirmStop = signal(false);

  protected readonly stats = computed(() => computeStats(this.sessions(), this.progress()));

  /** Totaux par semaine : servent au graphique et aux mini-courbes des cartes. */
  private readonly weeks = computed(() => sessionsPerWeek(this.sessions(), Date.now()));
  protected readonly sparkSessions = computed(() => this.weeks().map(w => w.count));
  protected readonly sparkQuestions = computed(() => this.weeks().map(w => w.questions));
  protected readonly sparkCorrect = computed(() => this.weeks().map(w => w.correct));
  protected readonly sparkRate = computed(() => this.weeks().map(w => (w.questions > 0 ? Math.round((w.correct / w.questions) * 100) : null)));

  constructor() {
    // Le polling ne démarre que s'il y a au moins un enfant (sinon /status répond 404)
    effect(() => {
      if (this.selected.children().length > 0) this.live.begin();
    });

    // Statistiques : rechargées quand l'enfant change, quand une leçon se termine ou sur « Réessayer ».
    // switchMap annule la requête précédente ; la progression passe par le cache du service.
    toObservable(computed(() => ({
      id: this.selected.selectedChild()?.id ?? null,
      finished: this.live.lessonsFinished(),
      retry: this.statsRetry(),
    })))
      .pipe(
        switchMap(({ id }) => {
          if (id === null) return of(null);
          this.statsLoading.set(true);
          this.sessionsError.set('');
          this.progressError.set('');
          return forkJoin([
            this.sessionsApi.list(id).pipe(
              map(data => ({ data, error: '' })),
              catchError(err => of({ data: [] as SessionSummary[], error: errorMessage(err) }))),
            this.sessionsApi.progressCached(id).pipe(
              map(data => ({ data: data as Progress[] | null, error: '' })),
              catchError(err => of({ data: null as Progress[] | null, error: errorMessage(err) }))),
          ]).pipe(finalize(() => this.statsLoading.set(false)));
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(result => {
        this.sessions.set(result ? result[0].data : []);
        this.progress.set(result ? result[1].data : null);
        this.sessionsError.set(result ? result[0].error : '');
        this.progressError.set(result ? result[1].error : '');
      });
  }

  ngOnInit(): void {
    this.loadTopics();
  }

  protected loadTopics(): void {
    this.topicsError.set('');
    this.topicsApi.cached().subscribe({
      next: list => this.topics.set(list),
      error: err => this.topicsError.set(errorMessage(err)),
    });
  }

  protected reloadStats(): void {
    this.statsRetry.update(n => n + 1);
  }

  protected start(req: StartRequest): void {
    if (this.submitting()) return;
    this.startError.set('');
    this.startErrorStatus.set(null);
    this.submitting.set(true);
    this.dollApi.start(req.childId, req.topicId).pipe(finalize(() => this.submitting.set(false))).subscribe({
      next: () => {
        this.live.markStarting();
        this.toast.show('Leçon demandée à la poupée.');
      },
      error: (err: unknown) => {
        this.startErrorStatus.set(err instanceof HttpErrorResponse ? err.status : null);
        this.startError.set(errorMessage(err, {
          404: 'Choisissez un enfant et une leçon valides.',
          409: 'La poupée est occupée, réessayez dans quelques secondes.',
          503: 'Serveur indisponible.',
        }));
      },
    });
  }

  protected stop(): void {
    this.confirmStop.set(false);
    if (this.stopping()) return;
    this.stopping.set(true);
    this.dollApi.stop().pipe(finalize(() => this.stopping.set(false))).subscribe({
      next: r => {
        this.startError.set('');
        this.startErrorStatus.set(null);
        this.toast.show(r.stopped ? 'Leçon arrêtée.' : 'Aucune leçon en cours.');
        this.live.refresh();
      },
      error: err => this.toast.show(errorMessage(err), 'error'),
    });
  }
}
