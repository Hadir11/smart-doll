import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { TunisTimePipe } from '../../../core/pipes/tunis-time.pipe';
import { ChildSummary } from '../../../core/utils/dashboard-stats';
import { Avatar } from '../../../shared/ui/avatar/avatar';
import { ScrollRow } from '../../../shared/ui/scroll-row/scroll-row';

/**
 * « Mes enfants » : une carte par enfant (sessions, réussite, dernière leçon), sur une rangée qui défile avec des flèches.
 * Un clic ouvre la progression détaillée de cet enfant (la page choisit l'enfant, pas ce composant).
 */
@Component({
  selector: 'app-children-overview',
  imports: [Avatar, ScrollRow, TunisTimePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section aria-label="Mes enfants">
      <h3 class="card-title mb-1">Mes enfants</h3>
      @if (children().length === 0) {
        <div class="card flex flex-wrap items-center justify-between gap-3">
          <p class="page-intro">Aucun enfant pour le moment. Ajoutez-en un pour suivre ses progrès.</p>
          <button type="button" (click)="add.emit()" class="btn btn-line">Ajouter un enfant</button>
        </div>
      } @else {
      <app-scroll-row>
      <div class="flex w-max min-w-full gap-3">
        @for (c of children(); track c.childId) {
          <button type="button" (click)="opened.emit(c.childId)"
                  class="card card-hover flex w-80 shrink-0 flex-col gap-3 !p-4 text-left focus-visible:outline-2 focus-visible:outline-primary"
                  [attr.aria-label]="'Voir la progression de ' + c.name">
            <span class="flex items-center gap-3">
              <app-avatar [name]="c.name" [childId]="c.childId" [size]="44" />
              <span class="min-w-0 flex-1">
                <span class="block truncate text-base font-extrabold text-navy">{{ c.name }}</span>
                <span class="block text-xs text-muted">{{ c.age === null ? 'âge non précisé' : c.age + ' ans' }}</span>
              </span>
              <span class="badge badge-soft">{{ c.rate === null ? '—' : c.rate + ' %' }}</span>
            </span>

            <span class="block h-2 overflow-hidden rounded-full bg-line" role="img"
                  [attr.aria-label]="c.rate === null ? 'Pas encore de réponses' : 'Réussite : ' + c.rate + ' %'">
              <span class="block h-full rounded-full bg-accent" [style.width.%]="c.rate ?? 0"></span>
            </span>

            <span class="flex items-center justify-between gap-2 text-xs text-muted">
              <span>{{ c.sessions }} session{{ c.sessions > 1 ? 's' : '' }} · {{ c.correct }}/{{ c.questions }} bonnes réponses</span>
            </span>
            <span class="text-xs text-muted">
              {{ c.lastAt ? 'Dernière leçon : ' : 'Aucune leçon pour le moment' }}{{ c.lastAt ? (c.lastAt | tunisTime) : '' }}
            </span>
          </button>
        }
      </div>
      </app-scroll-row>
      }
    </section>
  `,
})
export class ChildrenOverview {
  readonly children = input.required<ChildSummary[]>();
  readonly opened = output<number>();
  /** Clic sur « Ajouter un enfant » quand la liste est vide. */
  readonly add = output<void>();
}
