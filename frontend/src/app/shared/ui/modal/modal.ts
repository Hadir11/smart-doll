import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, HostListener, afterNextRender, inject, input, output, viewChild } from '@angular/core';
import { DOCUMENT } from '@angular/common';
import { Icon } from '../icon/icon';

/**
 * Fenêtre modale réutilisable (le contenu est projeté avec <ng-content>).
 * Le parent l'affiche avec @if et écoute (closed). Elle :
 *  - se ferme avec Échap, la croix ou un clic sur le fond ;
 *  - bloque le défilement de la page derrière ;
 *  - donne le focus au premier champ, puis le rend à l'élément précédent à la fermeture.
 */
@Component({
  selector: 'app-modal',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="modal-backdrop fixed inset-0 z-50 flex items-end justify-center bg-navy/50 p-4 sm:items-center"
         (click)="closed.emit()">
      <div #panel role="dialog" aria-modal="true" [attr.aria-label]="title()"
           class="modal-panel max-h-[90vh] w-full overflow-y-auto rounded-card bg-white p-6 shadow-pop"
           [class]="widthClass()" (click)="$event.stopPropagation()">
        <div class="mb-4 flex items-start justify-between gap-3">
          <h2 class="card-title">{{ title() }}</h2>
          <button type="button" (click)="closed.emit()" aria-label="Fermer"
                  class="-mr-2 -mt-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-primary-soft">
            <app-icon name="close" [size]="20" />
          </button>
        </div>
        <ng-content />
      </div>
    </div>
  `,
})
export class Modal {
  private readonly doc = inject(DOCUMENT);
  private readonly panel = viewChild.required<ElementRef<HTMLElement>>('panel');

  readonly title = input.required<string>();
  readonly widthClass = input('max-w-lg');
  readonly closed = output<void>();

  constructor() {
    const previous = this.doc.activeElement as HTMLElement | null;
    const body = this.doc.body;
    const oldOverflow = body.style.overflow;
    body.style.overflow = 'hidden';

    afterNextRender(() => {
      this.panel().nativeElement.querySelector<HTMLElement>('input, textarea, select')?.focus();
    });

    inject(DestroyRef).onDestroy(() => {
      body.style.overflow = oldOverflow;
      previous?.focus?.();
    });
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.closed.emit();
  }
}
