import { Component, input } from '@angular/core';

/** Squelette de chargement : quelques blocs qui pulsent à la place du contenu en attente. */
@Component({
  selector: 'app-skeleton',
  template: `
    <div class="space-y-3" role="status" aria-label="Chargement en cours">
      @for (i of rows(); track i) {
        <div class="skeleton" [style.height.px]="height()"></div>
      }
    </div>
  `,
})
export class Skeleton {
  readonly count = input(3);
  readonly height = input(72);

  protected rows(): number[] {
    return Array.from({ length: this.count() }, (_, i) => i);
  }
}
