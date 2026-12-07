import { NgStyle } from '@angular/common';
import { Component, computed, inject, input } from '@angular/core';
import { ChildPhotoService } from '../../../core/services/child-photo.service';

// Couleurs de la charte (variables CSS de styles.css), choisies selon le nom
const TONES = ['var(--color-primary)', 'var(--color-accent)', 'var(--color-primary-dark)', 'var(--color-success-ink)'];

/**
 * Pastille ronde : <app-avatar name="Lina" [size]="40" />
 * - Sans photo : l'initiale de la personne. La couleur est déduite du nom (même nom = même couleur).
 * - Avec `childId` : la photo choisie par le parent pour cet enfant, si elle existe (voir ChildPhotoService).
 */
@Component({
  selector: 'app-avatar',
  imports: [NgStyle],
  template: `
    @if (photo(); as src) {
      <img [src]="src" alt="" class="shrink-0 rounded-full object-cover select-none"
           [ngStyle]="{ 'width.px': size(), 'height.px': size() }" aria-hidden="true" />
    } @else {
      <span class="inline-flex shrink-0 items-center justify-center rounded-full font-extrabold text-white select-none"
            [ngStyle]="{ 'width.px': size(), 'height.px': size(), 'font-size.px': size() * 0.42, 'background-color': color() }"
            aria-hidden="true">
        {{ initial() }}
      </span>
    }
  `,
  styles: ':host { display: inline-flex; line-height: 0; }',
})
export class Avatar {
  private readonly photos = inject(ChildPhotoService);

  readonly name = input.required<string>();
  readonly size = input(40);
  /** Enfant dont on affiche la photo (facultatif). */
  readonly childId = input<number | null>(null);
  /** Image déjà connue (avatar du parent) : prioritaire sur la photo d'un enfant. */
  readonly src = input<string | null>(null);

  protected readonly photo = computed(() => {
    const own = this.src();
    if (own) return own;
    const id = this.childId();
    return id === null ? null : this.photos.photo(id);
  });
  protected readonly initial = computed(() => this.name().trim().charAt(0).toUpperCase() || '?');
  protected readonly color = computed(() => {
    const code = [...this.name()].reduce((sum, ch) => sum + ch.charCodeAt(0), 0);
    return TONES[code % TONES.length];
  });
}
