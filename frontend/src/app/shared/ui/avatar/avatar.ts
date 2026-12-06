import { NgStyle } from '@angular/common';
import { Component, computed, input } from '@angular/core';

// Couleurs de la charte (variables CSS de styles.css), choisies selon le nom
const TONES = ['var(--color-primary)', 'var(--color-accent)', 'var(--color-primary-dark)', 'var(--color-success-ink)'];

/**
 * Pastille ronde avec l'initiale d'une personne : <app-avatar name="Lina" [size]="40" />
 * La couleur est déduite du nom : le même nom a toujours la même couleur.
 */
@Component({
  selector: 'app-avatar',
  imports: [NgStyle],
  template: `
    <span class="inline-flex shrink-0 items-center justify-center rounded-full font-extrabold text-white select-none"
          [ngStyle]="{ 'width.px': size(), 'height.px': size(), 'font-size.px': size() * 0.42, 'background-color': color() }"
          aria-hidden="true">
      {{ initial() }}
    </span>
  `,
})
export class Avatar {
  readonly name = input.required<string>();
  readonly size = input(40);

  protected readonly initial = computed(() => this.name().trim().charAt(0).toUpperCase() || '?');
  protected readonly color = computed(() => {
    const code = [...this.name()].reduce((sum, ch) => sum + ch.charCodeAt(0), 0);
    return TONES[code % TONES.length];
  });
}
