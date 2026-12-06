import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { NgClass, TitleCasePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { finalize } from 'rxjs';
import { Topic, TopicInput } from '../../core/models/api.models';
import { ToastService } from '../../core/services/toast.service';
import { TopicsService } from '../../core/services/topics.service';
import { errorMessage } from '../../core/utils/api-error';
import { pageCount, paginate } from '../../core/utils/paginate';
import { ConfirmDialog } from '../../shared/ui/confirm-dialog/confirm-dialog';
import { EmptyState } from '../../shared/ui/empty-state/empty-state';
import { Modal } from '../../shared/ui/modal/modal';
import { Pagination } from '../../shared/ui/pagination/pagination';
import { Skeleton } from '../../shared/ui/skeleton/skeleton';
import { Icon } from '../../shared/ui/icon/icon';
import { TopicForm } from './topic-form';

/** Page Leçons : liste, ajout, modification, activation/désactivation et suppression (refusée si historique). */
@Component({
  selector: 'app-lecons',
  imports: [ConfirmDialog, EmptyState, Icon, Modal, NgClass, Pagination, Skeleton, TitleCasePipe, TopicForm],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mx-auto max-w-3xl space-y-5">
      <div class="flex items-center justify-between gap-3">
        <p class="page-intro">Les leçons que la poupée peut enseigner.</p>
        <button type="button" (click)="openNew()" class="btn btn-fill">
          <app-icon name="plus" [size]="16" /> Ajouter une leçon
        </button>
      </div>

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
      } @else if (topics().length === 0) {
        <app-empty-state title="Aucune leçon pour le moment"
          message="Créez une leçon : la poupée s’en servira pour poser des questions."
          actionLabel="Créer une leçon" (action)="openNew()" />
      } @else {
        <ul class="space-y-3">
          @for (t of pageTopics(); track t.id) {
            <li class="card card-hover !p-4">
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
              <div class="mt-3 flex flex-wrap justify-end gap-2">
                <button type="button" (click)="toggle(t)" class="btn btn-line !border-line !text-navy">
                  {{ t.active ? 'Désactiver' : 'Activer' }}
                </button>
                <button type="button" (click)="edit(t)" class="btn btn-line">Modifier</button>
                <button type="button" (click)="toDelete.set(t)" class="btn btn-warn">Supprimer</button>
              </div>
            </li>
          }
        </ul>
        <app-pagination [total]="topics().length" [pageSize]="pageSize" [(page)]="page" />
      }
    </div>

    @if (formOpen()) {
      <app-modal [title]="editing() ? 'Modifier la leçon' : 'Ajouter une leçon'" (closed)="close()">
        <app-topic-form [topic]="editing()" [saving]="saving()" [error]="formError()" (saved)="save($event)" (cancelled)="close()" />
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

  protected readonly topics = signal<Topic[]>([]);
  protected readonly pageSize = 5;
  protected readonly page = signal(1);
  protected readonly pageTopics = computed(() => paginate(this.topics(), this.page(), this.pageSize));
  protected readonly loading = signal(false);
  protected readonly error = signal('');
  protected readonly formOpen = signal(false);
  protected readonly editing = signal<Topic | null>(null);
  protected readonly saving = signal(false);
  protected readonly formError = signal('');
  protected readonly toDelete = signal<Topic | null>(null);
  /** Message affiché après un refus de suppression (409), avec le bouton « Désactiver ». */
  protected readonly notice = signal<{ text: string; topic: Topic | null } | null>(null);

  ngOnInit(): void {
    this.load();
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

  protected save(body: TopicInput): void {
    const current = this.editing();
    this.saving.set(true);
    this.formError.set('');
    const request = current ? this.api.update(current.id, body) : this.api.add(body);
    request.pipe(finalize(() => this.saving.set(false))).subscribe({
      next: saved => {
        this.replace(saved);
        if (!current) this.page.set(pageCount(this.topics().length, this.pageSize));   // montre la leçon ajoutée (fin de liste)
        this.toast.show(current ? 'Leçon modifiée.' : 'Leçon ajoutée.');
        this.close();
      },
      error: err => this.formError.set(errorMessage(err)),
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
    const body: TopicInput = { title: t.title, subject: t.subject, content: t.content ?? '', active };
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
