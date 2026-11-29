import { Component, input } from '@angular/core';

/**
 * Petit ourson en SVG inline : sert de logo et d'avatar de la poupée (bulles de conversation).
 * Aucun fichier d'image : le dessin est dans le code, donc il ne peut pas être « cassé ».
 */
@Component({
  selector: 'app-bear-logo',
  template: `
    <svg [attr.width]="size()" [attr.height]="size()" viewBox="0 0 64 64" role="img" aria-label="Smart Doll">
      <circle cx="14" cy="16" r="9" fill="var(--color-primary)" />
      <circle cx="50" cy="16" r="9" fill="var(--color-primary)" />
      <circle cx="14" cy="16" r="4.5" fill="var(--color-primary-soft)" />
      <circle cx="50" cy="16" r="4.5" fill="var(--color-primary-soft)" />
      <circle cx="32" cy="35" r="24" fill="var(--color-accent)" />
      <ellipse cx="32" cy="43" rx="11" ry="8.5" fill="var(--color-primary-soft)" />
      <circle cx="23" cy="31" r="3" fill="var(--color-navy)" />
      <circle cx="41" cy="31" r="3" fill="var(--color-navy)" />
      <ellipse cx="32" cy="39" rx="3.4" ry="2.5" fill="var(--color-navy)" />
      <path d="M27 46c2.6 2.4 7.4 2.4 10 0" fill="none" stroke="var(--color-navy)" stroke-width="2" stroke-linecap="round" />
    </svg>
  `,
  styles: ':host { display: inline-flex; line-height: 0; }',
})
export class BearLogo {
  readonly size = input(40);
}
