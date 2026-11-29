import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Attempt, CurrentSession } from '../../../core/models/api.models';
import { Icon } from '../../../shared/ui/icon/icon';

/**
 * Bandeau de la leçon en cours : numéro de question (le total n'est pas fourni par le backend)
 * et une étoile par réponse donnée : allumée si elle est correcte, éteinte sinon.
 */
@Component({
  selector: 'app-lesson-banner',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="rounded-card bg-linear-to-r from-primary to-primary-dark p-4 text-white shadow-card" aria-label="Leçon en cours">
      <div class="flex flex-wrap items-center gap-x-4 gap-y-2">
        <span class="badge bg-white/20 text-white">En direct</span>
        <p class="min-w-0 flex-1 text-sm">
          <strong>{{ session().topic_title }}</strong> avec <strong>{{ session().child_name }}</strong>
        </p>
        <p class="rounded-full bg-white px-3 py-1 text-sm font-extrabold text-primary-dark">Question {{ session().question_number }}</p>
      </div>
      @if (attempts().length > 0) {
        <ul class="mt-3 flex flex-wrap gap-1.5" aria-label="Réponses de l’enfant">
          @for (a of attempts(); track $index) {
            <li class="star-pop flex h-8 w-8 items-center justify-center rounded-full"
                [class]="a.is_correct ? 'bg-amber text-navy' : 'bg-white/20 text-white'"
                [attr.aria-label]="a.is_correct ? 'Bonne réponse' : 'Mauvaise réponse'">
              <app-icon [name]="a.is_correct ? 'star' : 'x'" [size]="16" />
            </li>
          }
        </ul>
      }
    </section>
  `,
})
export class LessonBanner {
  readonly session = input.required<CurrentSession>();
  readonly attempts = input<Attempt[]>([]);
}
