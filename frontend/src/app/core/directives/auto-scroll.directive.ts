import { Directive, ElementRef, afterRenderEffect, inject, input } from '@angular/core';

/**
 * Défile automatiquement vers le bas quand la valeur liée change :
 *   <div class="overflow-y-auto" [appAutoScroll]="messages().length">
 * `afterRenderEffect` s'exécute APRÈS que le DOM est mis à jour : le nouveau message existe déjà
 * quand on mesure `scrollHeight`. L'animation douce est désactivée si l'utilisateur préfère moins de mouvement.
 */
@Directive({ selector: '[appAutoScroll]' })
export class AutoScroll {
  readonly appAutoScroll = input<unknown>();
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef);

  constructor() {
    afterRenderEffect(() => {
      this.appAutoScroll();                          // lire l'input = l'effect se relance à chaque changement
      const element = this.el.nativeElement;
      const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
      element.scrollTo({ top: element.scrollHeight, behavior: reduced ? 'auto' : 'smooth' });
    });
  }
}
