import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Attempt } from '../../../core/models/api.models';
import { Icon } from '../../../shared/ui/icon/icon';

/** Tentatives de l'enfant : question, réponse, et correct / incorrect. */
@Component({
  selector: 'app-attempt-list',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (attempts().length === 0) {
      <p class="page-intro">Aucune réponse pour le moment.</p>
    } @else {
      <ul class="space-y-2">
        @for (a of attempts(); track $index) {
          <li class="flex items-start gap-3 rounded-2xl border-2 p-3 text-sm"
              [class]="a.is_correct ? 'border-success/40 bg-success/10' : 'border-danger/30 bg-danger/10'">
            <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-white"
                  [class]="a.is_correct ? 'bg-success-ink' : 'bg-danger-ink'">
              <app-icon [name]="a.is_correct ? 'check' : 'x'" [size]="18" />
            </span>
            <span class="min-w-0 flex-1">
              <span class="block font-semibold text-navy">{{ a.question }}</span>
              <span class="block text-muted">Réponse : {{ a.child_answer }}</span>
              @if (a.difficulty !== null) {
                <span class="badge badge-soft mt-1">Niveau {{ a.difficulty }}</span>
              }
            </span>
            <span class="shrink-0 text-xs font-bold" [class]="a.is_correct ? 'text-success-ink' : 'text-danger-ink'">
              {{ a.is_correct ? 'Correct' : 'Incorrect' }}
            </span>
          </li>
        }
      </ul>
    }
  `,
})
export class AttemptList {
  readonly attempts = input.required<Attempt[]>();
}
