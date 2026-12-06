import { SlicePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SessionSummary } from '../../../core/models/api.models';
import { PercentLabelPipe } from '../../../core/pipes/percent.pipe';
import { TunisTimePipe } from '../../../core/pipes/tunis-time.pipe';
import { sessionPercent } from '../../../core/utils/dashboard-stats';

/** Les 4 dernières sessions (de tous les enfants : le nom de l'enfant s'affiche s'il est fourni), avec un lien vers le détail. */
@Component({
  selector: 'app-recent-sessions',
  imports: [RouterLink, PercentLabelPipe, SlicePipe, TunisTimePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="card flex h-full flex-col" aria-label="Activité récente">
      <div class="mb-2 flex items-center justify-between">
        <h3 class="card-title">Activité récente</h3>
        <a routerLink="/app/historique" class="text-sm font-bold text-primary hover:underline">Tout voir</a>
      </div>
      @if (sessions().length === 0) {
        <p class="page-intro">Aucune leçon pour le moment.</p>
      } @else {
        <ul class="flex flex-1 flex-col divide-y divide-line">
          @for (s of sessions() | slice: 0 : 4; track s.id) {
            <li class="flex flex-1">
              <a [routerLink]="['/app/historique', s.id]" class="flex min-h-11 w-full items-center gap-3 rounded-xl px-2 py-2 transition-colors hover:bg-primary-soft">
                <span class="min-w-0 flex-1">
                  <span class="block truncate text-sm font-bold text-navy">{{ s.topic }}</span>
                  <span class="block text-xs text-muted">@if (s.child_name) { <strong class="font-bold text-ink">{{ s.child_name }}</strong> · }{{ s.started_at | tunisTime }}</span>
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
  readonly sessions = input.required<(SessionSummary & { child_name?: string })[]>();   // déjà triées : la plus récente en premier
  protected readonly percent = sessionPercent;
}
