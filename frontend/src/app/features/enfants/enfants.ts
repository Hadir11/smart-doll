import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { finalize } from 'rxjs';
import { Child, ChildInput } from '../../core/models/api.models';
import { ChildrenService } from '../../core/services/children.service';
import { SelectedChildService } from '../../core/services/selected-child.service';
import { ToastService } from '../../core/services/toast.service';
import { errorMessage } from '../../core/utils/api-error';
import { pageCount, paginate } from '../../core/utils/paginate';
import { Avatar } from '../../shared/ui/avatar/avatar';
import { EmptyState } from '../../shared/ui/empty-state/empty-state';
import { Modal } from '../../shared/ui/modal/modal';
import { Pagination } from '../../shared/ui/pagination/pagination';
import { Skeleton } from '../../shared/ui/skeleton/skeleton';
import { Icon } from '../../shared/ui/icon/icon';
import { ChildForm } from './child-form';

/** Page Enfants : liste, ajout et modification (le backend n'a pas de route de suppression). */
@Component({
  selector: 'app-enfants',
  imports: [Avatar, ChildForm, EmptyState, Icon, Modal, Pagination, Skeleton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mx-auto max-w-3xl space-y-5">
      <div class="flex items-center justify-between gap-3">
        <p class="page-intro">Les enfants qui utilisent la poupée.</p>
        <button type="button" (click)="openNew()" class="btn btn-fill">
          <app-icon name="plus" [size]="16" /> Ajouter un enfant
        </button>
      </div>

      @if (store.loading() && !store.loaded()) {
        <app-skeleton [count]="3" />
      } @else if (store.error()) {
        <div class="alert-error" role="alert">
          {{ store.error() }}
          <button type="button" (click)="store.load()" class="ml-2 font-bold underline">Réessayer</button>
        </div>
      } @else if (store.children().length === 0) {
        <app-empty-state title="Aucun enfant pour le moment"
          message="Ajoutez un enfant pour pouvoir lancer des leçons avec la poupée."
          actionLabel="Ajouter un enfant" (action)="openNew()" />
      } @else {
        <ul class="space-y-3">
          @for (c of pageChildren(); track c.id) {
            <li class="card card-hover flex items-center gap-3 !p-4">
              <app-avatar [name]="c.name" [size]="48" />
              <div class="min-w-0 flex-1">
                <p class="truncate text-lg font-extrabold text-navy">{{ c.name }}</p>
                <p class="text-sm text-muted">{{ c.age === null ? 'Âge non précisé' : c.age + ' ans' }}</p>
              </div>
              <button type="button" (click)="edit(c)" [attr.aria-label]="'Modifier ' + c.name"
                      class="flex h-11 w-11 items-center justify-center rounded-full border-2 border-line text-navy transition-colors hover:bg-primary-soft">
                <app-icon name="edit" [size]="18" />
              </button>
            </li>
          }
        </ul>
        <app-pagination [total]="store.children().length" [pageSize]="pageSize" [(page)]="page" />
      }
    </div>

    @if (formOpen()) {
      <app-modal [title]="editing() ? 'Modifier l’enfant' : 'Ajouter un enfant'" (closed)="close()">
        <app-child-form [child]="editing()" [saving]="saving()" [error]="formError()" (saved)="save($event)" (cancelled)="close()" />
      </app-modal>
    }
  `,
})
export class Enfants {
  private readonly api = inject(ChildrenService);
  private readonly toast = inject(ToastService);
  protected readonly store = inject(SelectedChildService);

  protected readonly pageSize = 5;
  protected readonly page = signal(1);
  protected readonly pageChildren = computed(() => paginate(this.store.children(), this.page(), this.pageSize));

  protected readonly formOpen = signal(false);
  protected readonly editing = signal<Child | null>(null);
  protected readonly saving = signal(false);
  protected readonly formError = signal('');

  protected openNew(): void {
    this.editing.set(null);
    this.formError.set('');
    this.formOpen.set(true);
  }

  protected edit(child: Child): void {
    this.editing.set(child);
    this.formError.set('');
    this.formOpen.set(true);
  }

  protected close(): void {
    this.formOpen.set(false);
    this.editing.set(null);
  }

  protected save(body: ChildInput): void {
    const current = this.editing();
    this.saving.set(true);
    this.formError.set('');
    const request = current ? this.api.update(current.id, body) : this.api.add(body);
    request.pipe(finalize(() => this.saving.set(false))).subscribe({
      next: child => {
        this.store.upsert(child);
        if (!current) this.page.set(pageCount(this.store.children().length, this.pageSize));   // montre l’enfant ajouté
        this.toast.show(current ? 'Enfant modifié.' : 'Enfant ajouté.');
        this.close();
      },
      error: err => this.formError.set(errorMessage(err)),
    });
  }
}
