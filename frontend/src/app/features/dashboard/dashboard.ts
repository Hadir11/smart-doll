import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, effect, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { HttpErrorResponse } from '@angular/common/http';
import { Router } from '@angular/router';
import { catchError, finalize, forkJoin, map, of, switchMap } from 'rxjs';
import { Child, Progress, SessionSummary, Topic } from '../../core/models/api.models';
import { DollService } from '../../core/services/doll.service';
import { LiveLessonService } from '../../core/services/live-lesson.service';
import { ProfileService } from '../../core/services/profile.service';
import { SelectedChildService } from '../../core/services/selected-child.service';
import { SessionsService } from '../../core/services/sessions.service';
import { ToastService } from '../../core/services/toast.service';
import { TopicsService } from '../../core/services/topics.service';
import { SessionWithChild, childSummary, computeStats, sessionsPerWeek } from '../../core/utils/dashboard-stats';
import { errorMessage } from '../../core/utils/api-error';
import { ConfirmDialog } from '../../shared/ui/confirm-dialog/confirm-dialog';
import { EmptyState } from '../../shared/ui/empty-state/empty-state';
import { LessonSearch } from '../../shared/ui/lesson-search/lesson-search';
import { Skeleton } from '../../shared/ui/skeleton/skeleton';
import { ChildrenOverview } from './components/children-overview';
import { ConversationPanel } from './components/conversation-panel';
import { LessonBanner } from './components/lesson-banner';
import { LessonLauncher, StartRequest } from './components/lesson-launcher';
import { LessonResult } from './components/lesson-result';
import { RecentSessions } from './components/recent-sessions';
import { StatCard } from './components/stat-card';
import { WeeklyChart } from './components/weekly-chart';
import { WelcomeCard } from './components/welcome-card';

interface ChildData { child: Child; sessions: SessionSummary[]; progress: Progress[] | null; }
interface ChildResult extends ChildData { sessionsError: string; progressError: string; }

/**
 * Tableau de bord GLOBAL : état de la poupée, indicateurs de TOUS les enfants, une carte par enfant,
 * puis démarrage d'une leçon (c'est là, et seulement là, qu'on choisit un enfant).
 * Le détail d'un enfant se trouve dans Progression / Historique / Leçons (sélecteur de l'en-tête).
 * Statistiques calculées uniquement à partir de /sessions et /progress de chaque enfant.
 * Chaque bloc (poupée, leçons, statistiques) a son propre chargement, ses erreurs et son état vide :
 * un bloc qui échoue ne casse pas les autres.
 */
@Component({
  selector: 'app-dashboard', 
  imports: [
    ChildrenOverview, ConfirmDialog, ConversationPanel, EmptyState, LessonBanner, LessonLauncher, LessonResult, LessonSearch,
    RecentSessions, Skeleton, StatCard, WeeklyChart, WelcomeCard,
  ],
  providers: [LiveLessonService],   // une instance par page : le polling s'arrête quand on quitte la page
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './dashboard.html',
})
export class Dashboard implements OnInit {
  protected readonly router = inject(Router);
  private readonly dollApi = inject(DollService);
  private readonly sessionsApi = inject(SessionsService);
  private readonly topicsApi = inject(TopicsService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly selected = inject(SelectedChildService);
  protected readonly live = inject(LiveLessonService);
  /** Nom choisi pour la poupée (null = pas de nom). Le profil est chargé par le layout. */
  protected readonly dollName = inject(ProfileService).dollName;

  // Bloc « leçons »
  protected readonly topics = signal<Topic[]>([]);
  protected readonly topicsError = signal('');

  // Bloc « statistiques »
  /** Données de chaque enfant ; tout le reste (KPIs, graphique, activité) en est déduit. */
  private readonly perChild = signal<ChildData[]>([]);
  protected readonly sessions = computed<SessionWithChild[]>(() =>
    this.perChild()
      .flatMap(d => d.sessions.map(s => ({ ...s, child_id: d.child.id, child_name: d.child.name })))
      .sort((a, b) => b.started_at.localeCompare(a.started_at)));
  /** Progression de tous les enfants, ou null si l'une d'elles n'a pas pu être lue. */
  protected readonly progress = computed<Progress[] | null>(() => {
    const all = this.perChild();
    return all.length === 0 || all.some(d => d.progress === null) ? null : all.flatMap(d => d.progress as Progress[]);
  });
  protected readonly summaries = computed(() => this.perChild().map(d => childSummary(d.child, d.sessions)));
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

    // Statistiques de TOUS les enfants : rechargées quand la liste des enfants change, quand une leçon se termine
    // ou sur « Réessayer ». Choisir un enfant dans l'en-tête ne recharge rien (le tableau de bord est global).
    // switchMap annule la requête précédente ; la progression passe par le cache du service.
    toObservable(computed(() => ({
      children: this.selected.children(),
      finished: this.live.lessonsFinished(),
      retry: this.statsRetry(),
    })))
      .pipe(
        switchMap(({ children }) => {
          if (children.length === 0) return of([] as ChildResult[]);
          this.statsLoading.set(true);
          this.sessionsError.set('');
          this.progressError.set('');
          return forkJoin(children.map(child => forkJoin([
            this.sessionsApi.list(child.id).pipe(
              map(data => ({ data, error: '' })),
              catchError(err => of({ data: [] as SessionSummary[], error: errorMessage(err) }))),
            this.sessionsApi.progressCached(child.id).pipe(
              map(data => ({ data: data as Progress[] | null, error: '' })),
              catchError(err => of({ data: null as Progress[] | null, error: errorMessage(err) }))),
          ]).pipe(map(([s, p]): ChildResult => ({ child, sessions: s.data, progress: p.data, sessionsError: s.error, progressError: p.error })))))
            .pipe(finalize(() => this.statsLoading.set(false)));
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(results => {
        this.perChild.set(results.map(r => ({ child: r.child, sessions: r.sessions, progress: r.progress })));
        this.sessionsError.set(results.find(r => r.sessionsError)?.sessionsError ?? '');
        this.progressError.set(results.find(r => r.progressError)?.progressError ?? '');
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

  /** Carte d'un enfant : on ouvre sa progression détaillée (l'en-tête affiche alors cet enfant). */
  protected openChild(id: number): void {
    this.selected.select(id);
    void this.router.navigateByUrl('/app/progression');
  }

  protected manageLessons(childId: number): void {
    this.selected.select(childId);
    void this.router.navigateByUrl('/app/lecons');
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
