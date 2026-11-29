import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SessionSummary } from '../../../core/models/api.models';
import { PercentLabelPipe } from '../../../core/pipes/percent.pipe';
import { TunisTimePipe } from '../../../core/pipes/tunis-time.pipe';
import { sessionPercent } from '../../../core/utils/dashboard-stats';

/** Les 4 dernières sessions de l'enfant, avec un lien vers le détail. */
@Component({
  selector: 'app-recent-sessions',
  imports: [RouterLink, PercentLabelPipe, TunisTimePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="card" aria-label="Activité récente">
      <div class="mb-2 flex items-center justify-between">
        <h3 class="card-title">Activité récente</h3>
        <a routerLink="/app/historique" class="text-sm font-bold text-primary hover:underline">Tout voir</a>
      </div>
      @if (recent().length === 0) {
        <p class="page-intro">Aucune leçon pour le moment.</p>
      } @else {
        <ul class="divide-y divide-line">
          @for (s of recent(); track s.id) {
            <li>
              <a [routerLink]="['/app/historique', s.id]" class="flex min-h-11 items-center gap-3 rounded-xl px-2 py-2 transition-colors hover:bg-primary-soft">
                <span class="min-w-0 flex-1">
                  <span class="block truncate text-sm font-bold text-navy">{{ s.topic }}</span>
                  <span class="block text-xs text-muted">{{ s.started_at | tunisTime }}</span>
                </span>
                <span class="badge badge-soft">{{ percent(s) | percentLabel: '—' }}</span>
              </a>
            </li>
          }
        </ul>
      }
    </section>
  `,
})
export class RecentSessions {
  readonly sessions = input.required<SessionSummary[]>();   // déjà triées : la plus récente en premier
  protected readonly recent = computed(() => this.sessions().slice(0, 4));
  protected readonly percent = sessionPercent;
}
