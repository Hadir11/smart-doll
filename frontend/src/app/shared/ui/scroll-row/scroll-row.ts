import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterNextRender, inject, signal, viewChild } from '@angular/core';
import { Icon } from '../icon/icon';

/**
 * Rangée à défilement horizontal fluide avec flèches gauche / droite :
 *   <app-scroll-row><div class="flex w-max min-w-full gap-3"> …cartes… </div></app-scroll-row>
 * Les flèches n'apparaissent que si le contenu dépasse la largeur disponible (elles se superposent aux bords :
 * la mise en page ne bouge pas) et sont grisées au début / à la fin. Le défilement reste possible au doigt,
 * à la molette latérale et au clavier (le focus fait défiler jusqu'au bouton). Défilement instantané si l'utilisateur
 * préfère moins de mouvement.
 */
@Component({
  selector: 'app-scroll-row',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="relative">
      <!-- Marge intérieure : l'ombre et le léger soulèvement des cartes ne sont pas coupés par le défilement -->
      <div #scroller (scroll)="update()"
           class="-mx-1 overflow-x-auto scroll-smooth px-1 py-2 motion-reduce:scroll-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <ng-content />
      </div>
      @if (overflowing()) {
        <button type="button" (click)="scroll(-1)" [disabled]="!canLeft()" aria-label="Défiler vers la gauche"
                class="absolute left-0 top-1/2 z-10 flex h-11 w-11 -translate-x-1/3 -translate-y-1/2 items-center justify-center rounded-full border-2 border-line bg-white text-navy shadow-pop transition-all hover:bg-primary-soft active:scale-95 disabled:cursor-not-allowed disabled:opacity-40">
          <app-icon name="chevron-left" [size]="20" />
        </button>
        <button type="button" (click)="scroll(1)" [disabled]="!canRight()" aria-label="Défiler vers la droite"
                class="absolute right-0 top-1/2 z-10 flex h-11 w-11 translate-x-1/3 -translate-y-1/2 items-center justify-center rounded-full border-2 border-line bg-white text-navy shadow-pop transition-all hover:bg-primary-soft active:scale-95 disabled:cursor-not-allowed disabled:opacity-40">
          <app-icon name="chevron-right" [size]="20" />
        </button>
      }
    </div>
  `,
  styles: ':host { display: block; }',
})
export class ScrollRow {
  private readonly scroller = viewChild.required<ElementRef<HTMLDivElement>>('scroller');

  protected readonly overflowing = signal(false);
  protected readonly canLeft = signal(false);
  protected readonly canRight = signal(false);

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      const el = this.scroller().nativeElement;
      this.update();
      // Recalcul quand la rangée change de taille ou quand des cartes sont ajoutées / retirées
      const resize = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => this.update());
      resize?.observe(el);
      const mutation = typeof MutationObserver === 'undefined' ? null : new MutationObserver(() => this.update());
      mutation?.observe(el, { childList: true, subtree: true });
      destroyRef.onDestroy(() => {
        resize?.disconnect();
        mutation?.disconnect();
      });
    });
  }

  protected update(): void {
    const el = this.scroller().nativeElement;
    const max = el.scrollWidth - el.clientWidth;
    this.overflowing.set(max > 1);
    this.canLeft.set(el.scrollLeft > 1);
    this.canRight.set(el.scrollLeft < max - 1);
  }

  /** Avance d'environ 80 % de la largeur visible, en douceur. */
  protected scroll(direction: -1 | 1): void {
    const el = this.scroller().nativeElement;
    el.scrollBy({ left: direction * Math.max(el.clientWidth * 0.8, 120), behavior: 'smooth' });
  }
}
