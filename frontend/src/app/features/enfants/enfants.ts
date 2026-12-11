
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal
} from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { catchError, finalize, forkJoin, map, of, switchMap } from 'rxjs';

import { Child, ChildInput } from '../../core/models/api.models';
import { TunisTimePipe } from '../../core/pipes/tunis-time.pipe';
import { ChildPhotoService } from '../../core/services/child-photo.service';
import { ChildrenService } from '../../core/services/children.service';
import { SelectedChildService } from '../../core/services/selected-child.service';
import { SessionsService } from '../../core/services/sessions.service';
import { ToastService } from '../../core/services/toast.service';
import { errorMessage } from '../../core/utils/api-error';
import { ChildSummary, childSummary } from '../../core/utils/dashboard-stats';
import { fillerSlots, pageCount, paginate } from '../../core/utils/paginate';

import { Avatar } from '../../shared/ui/avatar/avatar';
import { ConfirmDialog } from '../../shared/ui/confirm-dialog/confirm-dialog';
import { EmptyState } from '../../shared/ui/empty-state/empty-state';
import { Icon } from '../../shared/ui/icon/icon';
import { Modal } from '../../shared/ui/modal/modal';
import { Pagination } from '../../shared/ui/pagination/pagination';
import { Skeleton } from '../../shared/ui/skeleton/skeleton';

import { ChildForm } from './child-form';

/**
 * Page Enfants : une carte par enfant (photo modifiable, âge, progression),
 * ajout, modification et suppression avec confirmation.
 * La progression d'une carte vient de GET /sessions?child_id= :
 * même calcul que le tableau de bord (childSummary).
 */
@Component({
  selector: 'app-enfants',
  imports: [
    Avatar,
    ChildForm,
    ConfirmDialog,
    EmptyState,
    Icon,
    Modal,
    Pagination,
    Skeleton,
    TunisTimePipe
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mx-auto max-w-4xl space-y-4">
      <div class="flex items-center justify-between gap-3">
        <h2 class="card-title">Les enfants qui utilisent la poupée</h2>

        <button type="button" (click)="openNew()" class="btn btn-fill">
          <app-icon name="plus" [size]="16" />
          Ajouter un enfant
        </button>
      </div>

      @if (store.loading() && !store.loaded()) {
        <app-skeleton [count]="3" />

      } @else if (store.error()) {
        <div class="alert-error" role="alert">
          {{ store.error() }}
          <button
            type="button"
            (click)="store.load()"
            class="ml-2 font-bold underline">
            Réessayer
          </button>
        </div>

      } @else if (store.children().length === 0) {
        <app-empty-state
          title="Aucun enfant pour le moment"
          message="Ajoutez un enfant pour pouvoir lancer des leçons avec la poupée."
          actionLabel="Ajouter un enfant"
          (action)="openNew()" />

      } @else {
        <!-- 2 cartes par rangée -->
        <ul class="grid auto-rows-fr grid-cols-[repeat(auto-fill,minmax(min(100%,21rem),1fr))] gap-6">
          @for (c of pageChildren(); track c.id) {
            <li class="card card-hover flex flex-col gap-5 !p-6">
              <div class="flex items-start gap-3">

                <!-- Clic sur la photo : choix d'une image sur l'appareil -->
                <input
                  #photoInput
                  type="file"
                  accept="image/*"
                  class="hidden"
                  tabindex="-1"
                  aria-hidden="true"
                  (change)="pickPhoto(c, photoInput)" />

                <button
                  type="button"
                  (click)="photoInput.click()"
                  [attr.aria-label]="'Changer la photo de ' + c.name"
                  class="relative shrink-0 rounded-full focus-visible:outline-2 focus-visible:outline-primary">

                  <app-avatar [name]="c.name" [childId]="c.id" [size]="84" />

                  <span
                    class="absolute -bottom-1 -right-1 flex h-8 w-8 items-center justify-center rounded-full bg-primary text-white ring-2 ring-white"
                    aria-hidden="true">
                    <app-icon name="camera" [size]="16" />
                  </span>
                </button>

                <div class="min-w-0 flex-1">
                  <p class="truncate text-xl font-extrabold text-navy">
                    {{ c.name }}
                  </p>

                  <p class="text-base text-muted">
                    {{ c.age === null ? 'Âge non précisé' : c.age + ' ans' }}
                  </p>

                  @if (photos.photo(c.id)) {
                    <button
                      type="button"
                      (click)="removePhoto(c)"
                      class="min-h-11 text-xs font-bold text-muted underline hover:text-danger-ink">
                      Retirer la photo
                    </button>
                  }
                </div>

                <!-- Modifier -->
                <button
                  type="button"
                  (click)="edit(c)"
                  [attr.aria-label]="'Modifier ' + c.name"
                  class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 border-line text-navy transition-colors hover:bg-primary-soft">

                  <app-icon name="edit" [size]="18" />
                </button>

                <!-- Supprimer -->
                <button
                  type="button"
                  (click)="toDelete.set(c)"
                  [attr.aria-label]="'Supprimer ' + c.name"
                  class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 border-line text-danger-ink transition-colors hover:bg-red-50">

                  <app-icon name="trash" [size]="18" />
                </button>
              </div>

              <!-- Progression de l'enfant -->
              <div class="mt-auto space-y-2">
                @if (summaryOf(c.id); as s) {
                  <div class="flex items-center justify-between gap-2">
                    <span class="text-sm font-bold text-navy">
                      Taux de réussite
                    </span>

                    <span class="badge badge-soft">
                      {{ s.rate === null ? '—' : s.rate + ' %' }}
                    </span>
                  </div>

                  <span
                    class="block h-3 overflow-hidden rounded-full bg-line"
                    role="img"
                    [attr.aria-label]="s.rate === null ? 'Pas encore de réponses' : 'Réussite : ' + s.rate + ' %'">

                    <span
                      class="block h-full rounded-full bg-accent transition-[width] duration-700 motion-reduce:transition-none"
                      [style.width.%]="s.rate ?? 0">
                    </span>
                  </span>

                  <p class="text-sm text-muted">
                    {{ s.sessions }} session{{ s.sessions > 1 ? 's' : '' }}
                    · {{ s.correct }}/{{ s.questions }} bonnes réponses
                  </p>

                  <p class="text-sm text-muted">
                    {{ s.lastAt ? 'Dernière leçon : ' : 'Aucune leçon pour le moment' }}
                    {{ s.lastAt ? (s.lastAt | tunisTime) : '' }}
                  </p>

                } @else if (statsLoading()) {
                  <p class="text-xs text-muted" role="status">
                    Chargement de la progression…
                  </p>

                } @else {
                  <p class="text-xs text-muted">
                    Progression indisponible pour le moment.
                  </p>
                }

                <button
                  type="button"
                  (click)="openProgress(c)"
                  class="btn btn-line mt-1 w-full">
                  Voir la progression
                </button>
              </div>
            </li>
          }

          <!-- Emplacements vides pour garder la hauteur de la grille -->
          @for (n of filler(); track n) {
            <li class="invisible" aria-hidden="true"></li>
          }
        </ul>

        <app-pagination
          [total]="store.children().length"
          [pageSize]="pageSize"
          [(page)]="page" />
      }
    </div>

    <!-- Modal ajout / modification -->
    @if (formOpen()) {
      <app-modal
        #modal
        [title]="editing() ? 'Modifier l’enfant' : 'Ajouter un enfant'"
        [confirmClose]="true"
        (closed)="close()">

        <app-child-form
          [child]="editing()"
          [saving]="saving()"
          [error]="formError()"
          (saved)="save($event)"
          (cancelled)="modal.requestClose()" />

      </app-modal>
    }

    <!-- Confirmation de suppression -->
    @if (toDelete(); as child) {
      <app-confirm-dialog
        title="Supprimer cet enfant ?"
        [message]="'Êtes-vous sûr de vouloir supprimer ' + child.name + ' ? Ses leçons et son historique seront également supprimés définitivement.'"
        confirmLabel="Supprimer"
        [danger]="true"
        (confirmed)="remove(child)"
        (cancelled)="toDelete.set(null)" />
    }
  `,
})
export class Enfants {
  private readonly api = inject(ChildrenService);
  private readonly sessionsApi = inject(SessionsService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);

  protected readonly store = inject(SelectedChildService);
  protected readonly photos = inject(ChildPhotoService);

  protected readonly pageSize = 4;
  protected readonly page = signal(1);

  protected readonly pageChildren = computed(() =>
    paginate(this.store.children(), this.page(), this.pageSize)
  );

  protected readonly filler = computed(() =>
    fillerSlots(
      this.store.children().length,
      this.pageChildren().length,
      this.pageSize
    )
  );

  /** Progression de chaque enfant. */
  private readonly summaries = signal<Record<number, ChildSummary>>({});
  protected readonly statsLoading = signal(false);

  /** Formulaire ajout / modification. */
  protected readonly formOpen = signal(false);
  protected readonly editing = signal<Child | null>(null);
  protected readonly saving = signal(false);
  protected readonly formError = signal('');

  /** Enfant sélectionné pour la suppression. */
  protected readonly toDelete = signal<Child | null>(null);

  constructor() {
    // Rechargement des statistiques quand la liste des enfants change.
    toObservable(this.store.children)
      .pipe(
        switchMap(children => {
          if (children.length === 0) {
            return of([] as (ChildSummary | null)[]);
          }

          this.statsLoading.set(true);

          return forkJoin(
            children.map(child =>
              this.sessionsApi.list(child.id).pipe(
                map(sessions => childSummary(child, sessions)),
                catchError(() => of(null))
              )
            )
          ).pipe(
            finalize(() => this.statsLoading.set(false))
          );
        }),
        takeUntilDestroyed(inject(DestroyRef))
      )
      .subscribe(list => {
        const byId: Record<number, ChildSummary> = {};

        for (const s of list) {
          if (s) {
            byId[s.childId] = s;
          }
        }

        this.summaries.set(byId);
      });
  }

  protected summaryOf(childId: number): ChildSummary | undefined {
    return this.summaries()[childId];
  }

  /** Photo choisie sur l'appareil. */
  protected pickPhoto(child: Child, input: HTMLInputElement): void {
    const file = input.files?.[0];
    input.value = '';

    if (!file) return;

    this.photos.set(child.id, file).then(
      () => this.toast.show(`Photo de ${child.name} enregistrée.`),
      (err: unknown) =>
        this.toast.show(
          err instanceof Error
            ? err.message
            : 'Impossible d’enregistrer la photo.',
          'error'
        )
    );
  }

  protected removePhoto(child: Child): void {
    this.photos.remove(child.id);
    this.toast.show(`Photo de ${child.name} retirée.`);
  }

  /** Ouvre la progression détaillée de l'enfant. */
  protected openProgress(child: Child): void {
    this.store.select(child.id);
    void this.router.navigateByUrl('/app/progression');
  }

  /** Ouvre le formulaire de création. */
  protected openNew(): void {
    this.editing.set(null);
    this.formError.set('');
    this.formOpen.set(true);
  }

  /** Ouvre le formulaire de modification. */
  protected edit(child: Child): void {
    this.editing.set(child);
    this.formError.set('');
    this.formOpen.set(true);
  }

  /** Ferme le formulaire. */
  protected close(): void {
    this.formOpen.set(false);
    this.editing.set(null);
  }

  /** Supprime un enfant après confirmation. */
  protected remove(child: Child): void {
    this.toDelete.set(null);

    this.api.remove(child.id).subscribe({
      next: () => {
        // Actualiser la liste locale.
        this.store.children.update(children =>
          children.filter(c => c.id !== child.id)
        );

        // Supprimer la photo associée.
        this.photos.remove(child.id);

        // Adapter la pagination si nécessaire.
        this.page.set(
          Math.min(
            this.page(),
            pageCount(this.store.children().length, this.pageSize)
          )
        );

        this.toast.show('Enfant supprimé.');
      },

      error: err => {
        this.toast.show(errorMessage(err), 'error');
      },
    });
  }

  /** Ajout ou modification d'un enfant. */
  protected save(body: ChildInput): void {
    const current = this.editing();

    this.saving.set(true);
    this.formError.set('');

    const request = current
      ? this.api.update(current.id, body)
      : this.api.add(body);

    request
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: child => {
          this.store.upsert(child);

          if (!current) {
            // Afficher l'enfant ajouté sur la dernière page.
            this.page.set(
              pageCount(this.store.children().length, this.pageSize)
            );
          }

          this.toast.show(
            current ? 'Enfant modifié.' : 'Enfant ajouté.'
          );

          this.close();
        },

        error: err => {
          this.formError.set(errorMessage(err));
        },
      });
  }
}
