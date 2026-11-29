import { Directive, computed, input } from '@angular/core';

export type DollState = 'offline' | 'busy' | 'online';

/**
 * Directive personnalisée : colore un élément selon l'état de la poupée.
 *   <span [appStatusHighlight]="state()">En ligne</span>
 * hors ligne = rouge, occupée = ambre, en ligne et libre = vert.
 */
@Directive({
  selector: '[appStatusHighlight]',
  host: {
    '[class]': 'classes()',
    '[attr.data-state]': 'appStatusHighlight()',
  },
})
export class StatusHighlight {
  readonly appStatusHighlight = input.required<DollState>();

  protected readonly classes = computed(() => {
    switch (this.appStatusHighlight()) {
      case 'online': return 'badge badge-ok';
      case 'busy': return 'badge badge-busy';
      default: return 'badge badge-off';
    }
  });
}
