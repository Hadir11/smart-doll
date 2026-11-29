import { ChangeDetectionStrategy, Component, afterNextRender, computed, effect, input, signal } from '@angular/core';

export type Level = 1 | 2 | 3;

/**
 * Barre de progression arrondie. La couleur dépend du niveau de maîtrise (pas de la matière) :
 * niveau 1 ambre, niveau 2 orange, niveau 3 vert. Le remplissage se fait en douceur à l'apparition.
 */
@Component({
  selector: 'app-progress-bar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="h-3 w-full overflow-hidden rounded-full bg-primary-soft" role="progressbar"
         [attr.aria-valuenow]="clamped()" aria-valuemin="0" aria-valuemax="100" [attr.aria-label]="label()">
      <div class="h-full rounded-full transition-[width] duration-1000 ease-out motion-reduce:transition-none"
           [class]="color()" [style.width.%]="shown()"></div>
    </div>
  `,
})
export class ProgressBar {
  readonly percent = input(0);
  readonly level = input<Level>(2);
  readonly label = input('Progression');

  protected readonly clamped = computed(() => Math.max(0, Math.min(100, this.percent())));
  /** Largeur affichée : part de 0 au premier rendu pour que la barre se remplisse. */
  protected readonly shown = signal(0);
  protected readonly color = computed(() => (this.level() === 1 ? 'bg-amber' : this.level() === 2 ? 'bg-accent' : 'bg-success'));

  constructor() {
    const ready = signal(false);
    afterNextRender(() => ready.set(true));
    effect(() => this.shown.set(ready() ? this.clamped() : 0));
  }
}
