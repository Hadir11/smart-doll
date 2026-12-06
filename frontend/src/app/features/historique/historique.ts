import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SessionSummary } from '../../core/models/api.models';
import { PercentLabelPipe } from '../../core/pipes/percent.pipe';
import { TunisTimePipe } from '../../core/pipes/tunis-time.pipe';
import { SelectedChildService } from '../../core/services/selected-child.service';
import { SessionsService } from '../../core/services/sessions.service';
import { sessionPercent } from '../../core/utils/dashboard-stats';
import { errorMessage } from '../../core/utils/api-error';
import { fillerSlots, paginate } from '../../core/utils/paginate';
import { EmptyState } from '../../shared/ui/empty-state/empty-state';
import { Pagination } from '../../shared/ui/pagination/pagination';
import { Skeleton } from '../../shared/ui/skeleton/skeleton';

/** Historique : sessions de l'enfant choisi (sélecteur dans l'en-tête), la plus récente en premier. */
@Component({
  selector: 'app-historique',
  imports: [EmptyState, Pagination, PercentLabelPipe, RouterLink, Skeleton, TunisTimePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mx-auto max-w-4xl space-y-4">
      @if (selected.loaded() && !selected.selectedChild()) {
        <app-empty-state title="Aucun enfant" message="Ajoutez un enfant pour voir son historique."
          actionLabel="Ajouter un enfant" actionLink="/app/enfants" />
      } @else if (error()) {
        <p class="alert-error" role="alert">{{ error() }}</p>
      } @else if (loading()) {
        <app-skeleton [count]="4" [height]="76" />
      } @else if (sessions().length === 0) {
        <app-empty-state title="Aucune session pour le moment"
          message="Les leçons de {{ selected.selectedChild()?.name }} apparaîtront ici." />
      } @else {
        <h2 class="card-title">Sessions de {{ selected.selectedChild()?.name }}</h2>
        <ul class="grid auto-rows-fr gap-2">
          @for (s of pageSessions(); track s.id) {
            <li>
              <a [routerLink]="['/app/historique', s.id]"
                 class="card flex h-full items-center gap-3 !p-4 transition-colors hover:bg-primary-soft">
                <span class="min-w-0 flex-1">
                  <span class="block truncate font-bold text-navy">{{ s.topic }}</span>
                  <span class="block text-xs text-muted">{{ s.started_at | tunisTime }}</span>
                </span>
                <span class="text-right text-sm">
                  <span class="badge badge-soft">{{ percent(s) | percentLabel: '—' }}</span>
                  <span class="mt-1 block text-xs text-muted">{{ s.correct }} / {{ s.questions }} bonnes réponses</span>
                </span>
                @if (!s.ended_at) {
                  <span class="badge badge-busy">En cours</span>
                }
              </a>
            </li>
          }
          <!-- Emplacements vides : la dernière page garde la hauteur d'une page pleine (la pagination ne remonte pas) -->
          @for (n of filler(); track n) { <li class="invisible" aria-hidden="true"></li> }
        </ul>
        <app-pagination [total]="sessions().length" [pageSize]="pageSize" [(page)]="page" />
      }
    </div>
  `,
})
export class Historique {
  private readonly api = inject(SessionsService);
  protected readonly selected = inject(SelectedChildService);

  protected readonly sessions = signal<SessionSummary[]>([]);
  protected readonly pageSize = 5;
  protected readonly page = signal(1);
  protected readonly pageSessions = computed(() => paginate(this.sessions(), this.page(), this.pageSize));
  protected readonly filler = computed(() => fillerSlots(this.sessions().length, this.pageSessions().length, this.pageSize));
  protected readonly loading = signal(false);
  protected readonly error = signal('');
  protected readonly percent = sessionPercent;

  constructor() {
    // Recharge la liste quand l'enfant choisi change
    const childId = computed(() => this.selected.selectedChild()?.id ?? null);
    effect(onCleanup => {
      const id = childId();
      if (id === null) {
        this.sessions.set([]);
        return;
      }
      this.page.set(1);   // nouvel enfant : on repart de la première page
      this.loading.set(true);
      this.error.set('');
      const sub = this.api.list(id).subscribe({
        next: list => {
          this.sessions.set(list);
          this.loading.set(false);
        },
        error: err => {
          this.error.set(errorMessage(err));
          this.loading.set(false);
        },
      });
      onCleanup(() => sub.unsubscribe());
    });
  }
}
