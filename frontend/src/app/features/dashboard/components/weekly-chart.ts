import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { SessionSummary } from '../../../core/models/api.models';
import { sessionsPerWeek } from '../../../core/utils/dashboard-stats';
import { ChartCanvas } from '../../../shared/ui/chart-canvas/chart-canvas';

const WEEKS = 6;

/** Sessions par semaine (6 dernières semaines), calculées d'après started_at. */
@Component({
  selector: 'app-weekly-chart',
  imports: [ChartCanvas],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="card h-full" aria-label="Sessions par semaine">
      <h3 class="card-title mb-2">Sessions par semaine</h3>
      <app-chart-canvas [labels]="labels()" [values]="values()" label="Sessions"
                        ariaLabel="Nombre de sessions par semaine sur les six dernières semaines" />
    </section>
  `,
})
export class WeeklyChart {
  readonly sessions = input.required<SessionSummary[]>();
  /** Date « maintenant » (injectable pour les tests). */
  readonly now = input(Date.now());

  private readonly weeks = computed(() => sessionsPerWeek(this.sessions(), this.now(), WEEKS));
  protected readonly labels = computed(() =>
    this.weeks().map((w, i) => (i === WEEKS - 1 ? 'Cette semaine' : `Il y a ${WEEKS - 1 - i} sem.`)));
  protected readonly values = computed(() => this.weeks().map(w => w.count));
}
