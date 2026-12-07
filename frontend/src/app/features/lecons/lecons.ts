import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, effect, inject, signal, untracked } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { NgClass, TitleCasePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { catchError, finalize, forkJoin, of, switchMap } from 'rxjs';
import { Progress, SessionSummary, Topic, TopicInput } from '../../core/models/api.models';
import { TunisTimePipe } from '../../core/pipes/tunis-time.pipe';
import { SessionsService } from '../../core/services/sessions.service';
import { SelectedChildService } from '../../core/services/selected-child.service';
import { ToastService } from '../../core/services/toast.service';
import { TopicsService } from '../../core/services/topics.service';
import { errorMessage } from '../../core/utils/api-error';
import { fillerSlots, pageCount, paginate } from '../../core/utils/paginate';
import { ConfirmDialog } from '../../shared/ui/confirm-dialog/confirm-dialog';
import { EmptyState } from '../../shared/ui/empty-state/empty-state';
import { Modal } from '../../shared/ui/modal/modal';
import { Pagination } from '../../shared/ui/pagination/pagination';
import { Skeleton } from '../../shared/ui/skeleton/skeleton';
import { Icon } from '../../shared/ui/icon/icon';
import { LessonPick, LessonSearch } from '../../shared/ui/lesson-search/lesson-search';
import { ProgressBar } from '../../shared/ui/progress-bar/progress-bar';
import { TopicForm, TopicSubmit } from './topic-form';

/** Page Leçons de l'enfant choisi dans l'en-tête : liste, ajout, modification, activation/désactivation et suppression (refusée si historique). */
@Component({
  selector: 'app-lecons',
  imports: [ConfirmDialog, EmptyState, Icon, LessonSearch, Modal, NgClass, Pagination, ProgressBar, Skeleton, TitleCasePipe, TopicForm, TunisTimePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mx-auto max-w-4xl space-y-4">
      <div class="flex items-center justify-between gap-3">
        <h2 class="card-title">
          @if (selected.selectedChild(); as child) { Les leçons de {{ child.name }} }
          @else { Les leçons que la poupée peut enseigner }
        </h2>
        <button type="button" (click)="openNew()" class="btn btn-fill" [disabled]="!selected.selectedChild()">
          <app-icon name="plus" [size]="16" /> Ajouter une leçon
        </button>
      </div>

      <!-- Recherche dans les leçons de TOUS les enfants : titre surligné + enfants concernés -->
      @if (!loading() && !error() && topics().length > 0) {
        <app-lesson-search [topics]="topics()" [children]="selected.children()" (picked)="onPicked($event)" />
      }

      @if (notice(); as n) {
        <div class="alert-warn flex flex-wrap items-center gap-3" role="alert">
          <span class="flex-1">{{ n.text }}</span>
          @if (n.topic) {
            <button type="button" (click)="deactivate(n.topic)" class="btn btn-fill">Désactiver</button>
          }
          <button type="button" (click)="notice.set(null)" class="min-h-11 px-2 font-bold text-muted underline">Fermer</button>
        </div>
      }

      @if (loading()) {
        <app-skeleton [count]="3" [height]="110" />
      } @else if (error()) {
        <div class="alert-error" role="alert">
          {{ error() }}
          <button type="button" (click)="load()" class="ml-2 font-bold underline">Réessayer</button>
        </div>
      } @else if (selected.loaded() && !selected.selectedChild()) {
        <app-empty-state title="Aucun enfant" message="Ajoutez un enfant avant de créer des leçons."
          actionLabel="Ajouter un enfant" actionLink="/app/enfants" />
      } @else if (childTopics().length === 0) {
        <app-empty-state [title]="'Aucune leçon pour ' + (selected.selectedChild()?.name ?? 'cet enfant')"
          message="Créez une leçon : la poupée s’en servira pour poser des questions à cet enfant."
          actionLabel="Créer une leçon" (action)="openNew()" />
      } @else {
        <!-- 2 cartes par rangée ; la 3e se place sous la 1re, pas au centre -->
        <ul class="grid auto-rows-fr grid-cols-[repeat(auto-fill,minmax(min(100%,21rem),1fr))] gap-6">
          @for (t of pageTopics(); track t.id) {
            <li class="card card-hover flex flex-col !p-5">
              <div class="flex items-start gap-3">
                <div class="min-w-0 flex-1">
                  <p class="text-lg font-extrabold text-navy">{{ t.title }}</p>
                  @if (t.subject) { <span class="badge badge-soft mt-1">{{ t.subject | titlecase }}</span> }
                  <p class="mt-1 line-clamp-2 text-sm text-muted">{{ t.content }}</p>
                </div>
                <span class="badge shrink-0" [ngClass]="t.active ? 'badge-ok' : 'bg-line/60 text-muted'">
                  {{ t.active ? 'Active' : 'Inactive' }}
                </span>
              </div>

              <!-- Statistiques de CET enfant pour cette leçon (progression + sessions) -->
              <div class="mt-4 space-y-2 rounded-2xl bg-surface p-3" [attr.aria-label]="'Statistiques de ' + t.title">
                @if (statOf(t); as s) {
                  <div class="flex items-center justify-between gap-2">
                    <span class="flex items-center gap-0.5" role="img" [attr.aria-label]="'Niveau ' + s.level + ' sur 3'">
                      @for (n of [1, 2, 3]; track n) {
                        <span [class]="n <= s.level ? 'text-amber' : 'text-line'"><app-icon name="star" [size]="18" /></span>
                      }
                    </span>
                    <span class="badge badge-soft">{{ s.percent === null ? '—' : s.percent + ' %' }}</span>
                  </div>
                  <app-progress-bar [percent]="s.percent ?? 0" [level]="s.level" [label]="'Réussite : ' + t.title" />
                  <p class="text-xs text-muted">
                    Niveau {{ s.level }} sur 3 · {{ s.correct }}/{{ s.total }} bonnes réponses
                  </p>
                  <p class="text-xs text-muted">
                    {{ s.sessions }} session{{ s.sessions > 1 ? 's' : '' }}{{ s.lastAt ? ' · dernière : ' : '' }}{{ s.lastAt ? (s.lastAt | tunisTime) : '' }}
                  </p>
                } @else if (statsLoading()) {
                  <p class="text-xs text-muted" role="status">Chargement des statistiques…</p>
                } @else if (statsError()) {
                  <p class="text-xs text-muted">Statistiques indisponibles pour le moment.</p>
                } @else {
                  <p class="text-xs text-muted">Pas encore pratiquée : les statistiques apparaîtront après une première leçon.</p>
                }
              </div>

              <div class="mt-auto flex flex-wrap justify-end gap-2 pt-4">
                <button type="button" (click)="toggle(t)" class="btn btn-line !border-line !text-navy">
                  {{ t.active ? 'Désactiver' : 'Activer' }}
                </button>
                <button type="button" (click)="edit(t)" class="btn btn-line">Modifier</button>
                <button type="button" (click)="toDelete.set(t)" class="btn btn-warn">Supprimer</button>
              </div>
            </li>
          }
          <!-- Emplacements vides : la dernière page garde la hauteur d'une page pleine (la pagination ne remonte pas) -->
          @for (n of filler(); track n) { <li class="invisible" aria-hidden="true"></li> }
        </ul>
        <app-pagination [total]="childTopics().length" [pageSize]="pageSize" [(page)]="page" />
      }
    </div>

    @if (formOpen()) {
      <app-modal #modal [title]="editing() ? 'Modifier la leçon' : 'Ajouter une leçon'" [confirmClose]="true" (closed)="close()">
        <app-topic-form [topic]="editing()" [children]="selected.children()" [defaultChildId]="selected.selectedChild()?.id ?? null" [saving]="saving()" [error]="formError()" (saved)="save($event)" (cancelled)="modal.requestClose()" />
      </app-modal>
    }

    @if (toDelete(); as t) {
      <app-confirm-dialog title="Supprimer la leçon ?" [message]="'« ' + t.title + ' » sera supprimée définitivement.'"
        confirmLabel="Supprimer" [danger]="true" (confirmed)="remove(t)" (cancelled)="toDelete.set(null)" />
    }
  `,
})
export class Lecons implements OnInit {
  private readonly api = inject(TopicsService);
  private readonly toast = inject(ToastService);
  private readonly sessionsApi = inject(SessionsService);

  protected readonly selected = inject(SelectedChildService);

  /** Toutes les leçons du parent ; on n'affiche que celles de l'enfant choisi. */
  protected readonly topics = signal<Topic[]>([]);
  protected readonly childTopics = computed(() => {
    const id = this.selected.selectedChild()?.id;
    return this.topics().filter(t => t.child_id === id);
  });
  protected readonly pageSize = 4;   // 2 rangées de 2 cartes
  protected readonly page = signal(1);
  protected readonly pageTopics = computed(() => paginate(this.childTopics(), this.page(), this.pageSize));
  protected readonly filler = computed(() => fillerSlots(this.childTopics().length, this.pageTopics().length, this.pageSize));
  protected readonly loading = signal(false);
  protected readonly error = signal('');
  protected readonly formOpen = signal(false);
  protected readonly editing = signal<Topic | null>(null);
  protected readonly saving = signal(false);
  protected readonly formError = signal('');
  protected readonly toDelete = signal<Topic | null>(null);
  /** Message affiché après un refus de suppression (409), avec le bouton « Désactiver ». */
  protected readonly notice = signal<{ text: string; topic: Topic | null } | null>(null);

  /** Statistiques de l'enfant choisi : progression par leçon (par identifiant) et sessions (par titre de leçon). */
  private readonly progressByTopic = signal<Record<number, Progress>>({});
  private readonly sessionsByTitle = signal<Record<string, { count: number; lastAt: string }>>({});
  protected readonly statsLoading = signal(false);
  protected readonly statsError = signal(false);

  constructor() {
    // Autre enfant choisi : retour à la première page (ou à la page de la leçon trouvée par la recherche)
    effect(() => {
      this.selected.selectedChild();
      untracked(() => this.page.set(this.takePendingPage()));
    });

    // Statistiques rechargées à chaque changement d'enfant ; un échec n'empêche pas d'afficher les leçons.
    toObservable(computed(() => this.selected.selectedChild()?.id ?? null))
      .pipe(
        switchMap(id => {
          this.progressByTopic.set({});
          this.sessionsByTitle.set({});
          this.statsError.set(false);
          if (id === null) return of(null);
          this.statsLoading.set(true);
          return forkJoin([
            this.sessionsApi.progressCached(id).pipe(catchError(() => of(null))),
            this.sessionsApi.list(id).pipe(catchError(() => of(null))),
          ]).pipe(finalize(() => this.statsLoading.set(false)));
        }),
        takeUntilDestroyed(inject(DestroyRef)),
      )
      .subscribe(result => {
        if (!result) return;
        const [progress, sessions] = result as [Progress[] | null, SessionSummary[] | null];
        this.statsError.set(progress === null && sessions === null);
        this.progressByTopic.set(Object.fromEntries((progress ?? []).map(p => [p.topic_id, p])));
        const byTitle: Record<string, { count: number; lastAt: string }> = {};
        for (const s of sessions ?? []) {
          const cur = byTitle[s.topic];
          byTitle[s.topic] = { count: (cur?.count ?? 0) + 1, lastAt: cur && cur.lastAt > s.started_at ? cur.lastAt : s.started_at };
        }
        this.sessionsByTitle.set(byTitle);
      });
  }

  /** Statistiques d'une leçon pour l'enfant choisi, ou undefined si elle n'a jamais été pratiquée. */
  protected statOf(t: Topic) {
    const p = this.progressByTopic()[t.id];
    const s = this.sessionsByTitle()[t.title];
    if (!p && !s) return undefined;
    return {
      level: p?.level ?? 1,
      percent: p?.percent ?? null,
      correct: p?.correct ?? 0,
      total: p?.total ?? 0,
      sessions: s?.count ?? 0,
      lastAt: s?.lastAt ?? null,
    };
  }

  ngOnInit(): void {
    this.load();
  }

  /** Leçon choisie dans la recherche : on affiche l'enfant concerné, à la page où se trouve sa leçon. */
  private pendingTopicId: number | null = null;

  protected onPicked({ childId, topicId }: LessonPick): void {
    this.pendingTopicId = topicId;
    if (this.selected.selectedChild()?.id === childId) this.page.set(this.takePendingPage());
    else this.selected.select(childId);   // l'effet du constructeur place la page une fois l'enfant changé
  }

  private takePendingPage(): number {
    const id = this.pendingTopicId;
    this.pendingTopicId = null;
    const index = id === null ? -1 : this.childTopics().findIndex(t => t.id === id);
    return index < 0 ? 1 : Math.floor(index / this.pageSize) + 1;
  }

  protected load(): void {
    this.loading.set(true);
    this.error.set('');
    this.api.list().pipe(finalize(() => this.loading.set(false))).subscribe({
      next: list => this.topics.set(list),
      error: err => this.error.set(errorMessage(err)),
    });
  }

  protected openNew(): void {
    this.editing.set(null);
    this.formError.set('');
    this.formOpen.set(true);
  }

  protected edit(t: Topic): void {
    this.editing.set(t);
    this.formError.set('');
    this.formOpen.set(true);
  }

  protected close(): void {
    this.formOpen.set(false);
    this.editing.set(null);
  }

  protected save({ body, childIds }: TopicSubmit): void {
    const current = this.editing();
    this.saving.set(true);
    this.formError.set('');
    if (current) {
      this.api.update(current.id, { ...body, child_id: current.child_id }).pipe(finalize(() => this.saving.set(false))).subscribe({
        next: saved => {
          this.replace(saved);
          this.toast.show('Leçon modifiée.');
          this.close();
        },
        error: err => this.formError.set(errorMessage(err)),
      });
      return;
    }
    // Création : une leçon par enfant choisi
    this.api.addForChildren(body, childIds).pipe(finalize(() => this.saving.set(false))).subscribe({
      next: created => {
        created.forEach(t => this.replace(t));
        // On reste sur l'enfant de l'en-tête s'il est concerné, sinon on passe au premier enfant concerné
        if (!childIds.includes(this.selected.selectedChild()?.id ?? -1)) this.selected.select(childIds[0]);
        this.page.set(pageCount(this.childTopics().length, this.pageSize));   // montre la leçon ajoutée (fin de liste)
        this.toast.show(created.length > 1 ? `Leçon ajoutée pour ${created.length} enfants.` : 'Leçon ajoutée.');
        this.close();
      },
      error: err => {
        this.formError.set(errorMessage(err));
        this.load();   // certaines copies ont pu être créées avant l'erreur : on resynchronise la liste
      },
    });
  }

  protected toggle(t: Topic): void {
    this.deactivateOrActivate(t, !t.active);
  }

  protected deactivate(t: Topic): void {
    this.notice.set(null);
    this.deactivateOrActivate(t, false);
  }

  private deactivateOrActivate(t: Topic, active: boolean): void {
    const body: TopicInput = { child_id: t.child_id, title: t.title, subject: t.subject, content: t.content ?? '', active };
    this.api.update(t.id, body).subscribe({
      next: saved => {
        this.replace(saved);
        this.toast.show(active ? 'Leçon activée.' : 'Leçon désactivée.');
      },
      error: err => this.toast.show(errorMessage(err), 'error'),
    });
  }

  protected remove(t: Topic): void {
    this.toDelete.set(null);
    this.api.remove(t.id).subscribe({
      next: () => {
        this.topics.update(list => list.filter(x => x.id !== t.id));
        this.toast.show('Leçon supprimée.');
      },
      error: err => {
        if (err instanceof HttpErrorResponse && err.status === 409) {
          this.notice.set({ text: errorMessage(err), topic: t });   // message du serveur + bouton « Désactiver »
        } else {
          this.toast.show(errorMessage(err), 'error');
        }
      },
    });
  }

  private replace(saved: Topic): void {
    this.topics.update(list => (list.some(x => x.id === saved.id) ? list.map(x => (x.id === saved.id ? saved : x)) : [...list, saved]));
  }
}
