import { ChangeDetectionStrategy, Component, DestroyRef, PLATFORM_ID, computed, effect, inject, input, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { Icon, IconName } from '../../../shared/ui/icon/icon';

const COUNT_MS = 700;

/** Valeur intermédiaire du compteur animé (ease-out) : t va de 0 à 1. */
export function countAt(target: number, t: number): number {
  const eased = 1 - Math.pow(1 - Math.min(Math.max(t, 0), 1), 3);
  return Math.round(target * eased);
}

/**
 * Une statistique : icône illustrée, valeur qui monte jusqu'à son chiffre, libellé et mini-courbe.
 * Le compteur est coupé si l'utilisateur préfère moins de mouvement.
 */
@Component({
  selector: 'app-stat-card',
  imports: [Icon],
  host: { class: 'block h-full' },   // la carte remplit la case de la grille : toutes les cartes ont la même hauteur
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="card card-hover relative flex h-full flex-col gap-2 overflow-hidden !p-4">
      <div class="flex items-center gap-3">
        <span class="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl" [class]="tint()">
          <app-icon [name]="icon()" [size]="24" />
        </span>
        <div class="min-w-0">
          <p class="text-3xl font-extrabold leading-tight text-navy">{{ display() }}</p>
          <p class="text-xs font-semibold text-muted">{{ label() }}</p>
        </div>
      </div>
      @if (path(); as d) {
        <svg viewBox="0 0 100 28" preserveAspectRatio="none" class="h-8 w-full" role="img" [attr.aria-label]="sparkLabel()">
          <path [attr.d]="d" fill="none" stroke="var(--color-accent)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke" />
        </svg>
      } @else {
        <!-- Pas encore assez de points : trait pointillé, pour que la carte garde la même hauteur que les autres -->
        <div class="flex h-8 items-end" aria-hidden="true"><span class="w-full border-t-2 border-dashed border-line"></span></div>
      }
    </div>
  `,
})
export class StatCard {
  readonly icon = input<IconName>('star');
  readonly label = input.required<string>();
  /** Nombre à afficher ; null = pas de donnée (affiche « — »). */
  readonly value = input.required<number | null>();
  readonly suffix = input('');
  readonly tint = input('bg-primary-soft text-primary');
  /** Valeurs hebdomadaires pour la mini-courbe (null = semaine sans donnée). */
  readonly spark = input<(number | null)[]>([]);
  readonly sparkLabel = input('Évolution sur les dernières semaines');

  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly shown = signal(0);
  protected readonly display = computed(() => (this.value() === null ? '—' : `${this.shown()}${this.suffix()}`));

  /**
   * Courbe tracée seulement s'il y a au moins deux points réels. Les semaines sans donnée (null) sont ignorées :
   * les points réels sont répartis sur toute la largeur (sinon le taux de réussite, connu sur 2 semaines seulement,
   * ne ferait qu'un petit trait au bout de la carte).
   */
  protected readonly path = computed(() => {
    const pts = this.spark().filter((p): p is number => p !== null);
    if (pts.length < 2) return '';
    const max = Math.max(...pts, 1);
    const step = 100 / (pts.length - 1);
    return pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${(i * step).toFixed(1)} ${(26 - (p / max) * 24).toFixed(1)}`).join(' ');
  });

  constructor() {
    const destroyRef = inject(DestroyRef);
    let frame = 0;
    destroyRef.onDestroy(() => this.browser && cancelAnimationFrame(frame));

    effect(() => {
      const target = this.value();
      if (target === null) return;
      const reduced = this.browser && (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false);
      if (!this.browser || reduced) {
        this.shown.set(target);
        return;
      }
      const start = performance.now();
      const step = (now: number) => {
        const t = (now - start) / COUNT_MS;
        this.shown.set(countAt(target, t));
        if (t < 1) frame = requestAnimationFrame(step);
      };
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(step);
    });
  }
}
