import { Component, computed, input } from '@angular/core';

/** Humeur de la poupée : elle dort (hors ligne), est éveillée, fait un clin d'œil, réfléchit ou parle. */
export type DollMood = 'sleep' | 'awake' | 'wink' | 'think' | 'talk';

/**
 * Ourson expressif en SVG (mêmes formes et couleurs que le logo).
 * - sleep : yeux fermés et « z » qui flotte
 * - awake / wink : yeux ouverts, ou clin d'œil
 * - think : yeux levés et petites bulles
 * - talk : bouche ouverte
 * Elle respire quand elle attend et rebondit quand elle parle ou réfléchit (désactivé si mouvement réduit).
 */
@Component({
  selector: 'app-doll-face',
  template: `
    <svg [attr.width]="size()" [attr.height]="size()" viewBox="0 0 64 64" role="img"
         [attr.aria-label]="label()" [class]="motion()">
      <circle cx="14" cy="16" r="9" fill="var(--color-primary)" />
      <circle cx="50" cy="16" r="9" fill="var(--color-primary)" />
      <circle cx="14" cy="16" r="4.5" fill="var(--color-primary-soft)" />
      <circle cx="50" cy="16" r="4.5" fill="var(--color-primary-soft)" />
      <circle cx="32" cy="35" r="24" fill="var(--color-accent)" [attr.opacity]="mood() === 'sleep' ? 0.85 : 1" />
      <ellipse cx="32" cy="43" rx="11" ry="8.5" fill="var(--color-primary-soft)" />
      <ellipse cx="32" cy="39" rx="3.4" ry="2.5" fill="var(--color-navy)" />

      <!-- Yeux -->
      @switch (mood()) {
        @case ('sleep') {
          <path d="M19.5 31q3.5 3.5 7 0M37.5 31q3.5 3.5 7 0" fill="none" stroke="var(--color-navy)" stroke-width="2" stroke-linecap="round" />
          <text x="48" y="12" font-size="10" font-weight="800" fill="var(--color-primary-dark)" class="float-slow">z</text>
        }
        @case ('wink') {
          <circle cx="23" cy="31" r="3" fill="var(--color-navy)" />
          <path d="M37.5 31q3.5 -3.5 7 0" fill="none" stroke="var(--color-navy)" stroke-width="2" stroke-linecap="round" />
        }
        @case ('think') {
          <circle cx="23" cy="29" r="3" fill="var(--color-navy)" />
          <circle cx="41" cy="29" r="3" fill="var(--color-navy)" />
          <circle cx="55" cy="22" r="1.6" fill="var(--color-primary-dark)" />
          <circle cx="59" cy="16" r="2.4" fill="var(--color-primary-dark)" />
        }
        @default {
          <circle cx="23" cy="31" r="3" fill="var(--color-navy)" />
          <circle cx="41" cy="31" r="3" fill="var(--color-navy)" />
        }
      }

      <!-- Bouche -->
      @if (mood() === 'talk') {
        <ellipse cx="32" cy="46.5" rx="3.2" ry="3.4" fill="var(--color-navy)" />
      } @else if (mood() === 'sleep') {
        <path d="M29 46.5q3 1.5 6 0" fill="none" stroke="var(--color-navy)" stroke-width="2" stroke-linecap="round" />
      } @else {
        <path d="M27 46c2.6 2.4 7.4 2.4 10 0" fill="none" stroke="var(--color-navy)" stroke-width="2" stroke-linecap="round" />
      }
    </svg>
  `,
  styles: ':host { display: inline-flex; line-height: 0; }',
})
export class DollFace {
  readonly mood = input<DollMood>('awake');
  readonly size = input(64);

  protected readonly motion = computed(() => {
    switch (this.mood()) {
      case 'talk':
      case 'think': return 'doll-bounce';
      case 'sleep': return '';
      default: return 'doll-breathe';
    }
  });

  protected readonly label = computed(() => ({
    sleep: 'La poupée dort',
    awake: 'La poupée est éveillée',
    wink: 'La poupée fait un clin d’œil',
    think: 'La poupée réfléchit',
    talk: 'La poupée parle',
  })[this.mood()]);
}
