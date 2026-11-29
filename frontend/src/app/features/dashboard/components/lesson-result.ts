import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SessionDetail } from '../../../core/models/api.models';
import { PercentLabelPipe } from '../../../core/pipes/percent.pipe';

/** Résultat final affiché quand la leçon se termine (status.session redevient null). */
@Component({
  selector: 'app-lesson-result',
  imports: [RouterLink, PercentLabelPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="card border-2 border-success/50" aria-label="Résultat de la leçon">
      <h2 class="card-title">Leçon terminée : {{ detail().session.topic }}</h2>
      <p class="page-intro mt-1">
        {{ detail().session.child }} a répondu juste à {{ correct() }} question{{ correct() > 1 ? 's' : '' }} sur {{ total() }}
        ({{ percent() | percentLabel: 'aucune réponse' }}).
      </p>
      <div class="mt-3 flex flex-wrap gap-2">
        <a [routerLink]="['/app/historique', detail().session.id]" class="btn btn-fill">Voir le détail</a>
        <button type="button" (click)="closed.emit()" class="btn btn-line">Fermer</button>
      </div>
    </section>
  `,
})
export class LessonResult {
  readonly detail = input.required<SessionDetail>();
  readonly closed = output<void>();

  protected readonly total = computed(() => this.detail().attempts.length);
  protected readonly correct = computed(() => this.detail().attempts.filter(a => a.is_correct).length);
  protected readonly percent = computed(() => (this.total() > 0 ? Math.round((this.correct() / this.total()) * 100) : null));
}
