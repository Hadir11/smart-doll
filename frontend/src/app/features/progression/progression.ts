import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { Progress } from '../../core/models/api.models';
import { PercentLabelPipe } from '../../core/pipes/percent.pipe';
import { SelectedChildService } from '../../core/services/selected-child.service';
import { SessionsService } from '../../core/services/sessions.service';
import { errorMessage } from '../../core/utils/api-error';
import { fillerSlots, paginate } from '../../core/utils/paginate';
import { ChartCanvas } from '../../shared/ui/chart-canvas/chart-canvas';
import { EmptyState } from '../../shared/ui/empty-state/empty-state';
import { Icon } from '../../shared/ui/icon/icon';
import { Pagination } from '../../shared/ui/pagination/pagination';
import { Skeleton } from '../../shared/ui/skeleton/skeleton';
import { ProgressBar } from '../../shared/ui/progress-bar/progress-bar';

/** Progression par leçon (GET /children/{id}/progress) : pourcentage, niveau 1-3 et conseil fourni par le backend. */
@Component({
  selector: 'app-progression',
  imports: [ChartCanvas, EmptyState, Icon, Pagination, PercentLabelPipe, ProgressBar, Skeleton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mx-auto max-w-4xl space-y-4">
      @if (selected.loaded() && !selected.selectedChild()) {
        <app-empty-state title="Aucun enfant" message="Ajoutez un enfant pour suivre sa progression."
          actionLabel="Ajouter un enfant" actionLink="/app/enfants" />
      } @else if (error()) {
        <p class="alert-error" role="alert">{{ error() }}</p>
      } @else if (loading()) {
        <app-skeleton [count]="3" [height]="110" />
      } @else if (items().length === 0) {
        <app-empty-state title="Aucune leçon" message="Créez des leçons pour suivre la progression de l’enfant."
          actionLabel="Créer une leçon" actionLink="/app/lecons" />
      } @else {
        <h2 class="card-title">Progression de {{ selected.selectedChild()?.name }}</h2>

        @if (practiced().length > 0) {
          <section class="card" aria-label="Graphique de progression">
            <h3 class="card-title mb-2">Réussite par leçon</h3>
            <app-chart-canvas [labels]="labels()" [values]="values()" label="Réussite" unit=" %" [yMax]="100"
                              ariaLabel="Pourcentage de réussite pour chaque leçon pratiquée" />
          </section>
        }

        <!-- Le graphique reste en haut quelle que soit la page : seule la liste des leçons est paginée -->
        <ul class="grid auto-rows-fr gap-3">
          @for (p of pageItems(); track p.topic_id) {
            <li class="card card-hover !p-4">
              <div class="flex items-center justify-between gap-3">
                <p class="text-lg font-extrabold text-navy">{{ p.title }}</p>
                <span class="badge badge-soft">{{ p.percent | percentLabel }}</span>
              </div>
              @if (p.percent !== null) {
                <div class="mt-2"><app-progress-bar [percent]="p.percent" [level]="p.level" [label]="'Réussite : ' + p.title" /></div>
              }
              <div class="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1">
                <!-- Niveau 1 à 3 : trois étoiles, remplies jusqu'au niveau atteint -->
                <span class="flex items-center gap-0.5" role="img" [attr.aria-label]="'Niveau ' + p.level + ' sur 3'">
                  @for (n of stars; track n) {
                    <span [class]="n <= p.level ? 'star-pop text-amber' : 'text-line'" [style.animation-delay.ms]="n * 150"><app-icon name="star" [size]="22" /></span>
                  }
                </span>
                <span class="text-xs font-semibold text-muted">Niveau {{ p.level }} sur 3 · {{ p.correct }} bonne{{ p.correct > 1 ? 's' : '' }} réponse{{ p.correct > 1 ? 's' : '' }} sur {{ p.total }}</span>
              </div>
              <p class="mt-2 rounded-2xl bg-primary-soft px-3 py-2 text-sm text-navy">{{ p.advice }}</p>
            </li>
          }
          <!-- Emplacements vides : la dernière page garde la hauteur d'une page pleine (la pagination ne remonte pas) -->
          @for (n of filler(); track n) { <li class="invisible" aria-hidden="true"></li> }
        </ul>
        <app-pagination [total]="items().length" [pageSize]="pageSize" [(page)]="page" />
      }
    </div>
  `,
})
export class Progression {
  private readonly api = inject(SessionsService);
  protected readonly selected = inject(SelectedChildService);

  protected readonly stars = [1, 2, 3];
  protected readonly items = signal<Progress[]>([]);
  protected readonly pageSize = 3;
  protected readonly page = signal(1);
  protected readonly pageItems = computed(() => paginate(this.items(), this.page(), this.pageSize));
  protected readonly filler = computed(() => fillerSlots(this.items().length, this.pageItems().length, this.pageSize));
  protected readonly loading = signal(false);
  protected readonly error = signal('');

  /** Leçons déjà pratiquées (percent non null) : ce sont elles qui sont tracées. */
  protected readonly practiced = computed(() => this.items().filter(p => p.percent !== null));
  protected readonly labels = computed(() => this.practiced().map(p => p.title));
  protected readonly values = computed(() => this.practiced().map(p => p.percent));

  constructor() {
    const childId = computed(() => this.selected.selectedChild()?.id ?? null);
    effect(onCleanup => {
      const id = childId();
      if (id === null) {
        this.items.set([]);
        return;
      }
      this.page.set(1);   // nouvel enfant : on repart de la première page
      this.loading.set(true);
      this.error.set('');
      const sub = this.api.progressCached(id).subscribe({
        next: list => {
          this.items.set(list);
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
