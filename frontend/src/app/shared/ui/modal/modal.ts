import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, HostListener, afterNextRender, inject, input, output, signal, viewChild } from '@angular/core';
import { DOCUMENT } from '@angular/common';
import { ConfirmDialog } from '../confirm-dialog/confirm-dialog';
import { Icon } from '../icon/icon';

/**
 * Fenêtre modale réutilisable (le contenu est projeté avec <ng-content>).
 * Le parent l'affiche avec @if et écoute (closed). Elle :
 *  - NE se ferme PAS au clic sur le fond (on ne perd pas sa saisie par erreur) ;
 *  - se ferme avec Échap, la croix ou `requestClose()` (appelé par le bouton « Annuler » du formulaire) ;
 *  - avec `confirmClose`, demande d'abord « Annuler la saisie ? » avant d'émettre (closed) ;
 *  - bloque le défilement de la page derrière ;
 *  - donne le focus au premier champ, puis le rend à l'élément précédent à la fermeture.
 */
@Component({
  selector: 'app-modal',
  imports: [ConfirmDialog, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="modal-backdrop fixed inset-0 z-50 flex items-end justify-center bg-navy/50 p-4 sm:items-center">
      <div #panel role="dialog" aria-modal="true" [attr.aria-label]="title()"
           class="modal-panel max-h-[90vh] w-full overflow-y-auto rounded-card bg-white p-6 shadow-pop"
           [class]="widthClass()">
        <div class="mb-4 flex items-start justify-between gap-3">
          <h2 class="card-title">{{ title() }}</h2>
          <button type="button" (click)="requestClose()" aria-label="Fermer"
                  class="-mr-2 -mt-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-primary-soft">
            <app-icon name="close" [size]="20" />
          </button>
        </div>
        <ng-content />
      </div>
    </div>

    @if (confirming()) {
      <app-confirm-dialog title="Annuler la saisie ?" message="Les informations saisies ne seront pas enregistrées."
        confirmLabel="Oui, annuler" cancelLabel="Continuer la saisie" [danger]="true"
        (confirmed)="confirmed()" (cancelled)="confirming.set(false)" />
    }
  `,
})
export class Modal {
  private readonly doc = inject(DOCUMENT);
  private readonly panel = viewChild.required<ElementRef<HTMLElement>>('panel');

  readonly title = input.required<string>();
  readonly widthClass = input('max-w-lg');
  /** Demande confirmation avant de fermer (croix, Échap, « Annuler »). */
  readonly confirmClose = input(false);
  readonly closed = output<void>();

  protected readonly confirming = signal(false);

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

  /** Ferme la fenêtre, après confirmation si `confirmClose` est actif. Le parent l'appelle depuis « Annuler ». */
  requestClose(): void {
    if (this.confirmClose()) this.confirming.set(true);
    else this.closed.emit();
  }

  protected confirmed(): void {
    this.confirming.set(false);
    this.closed.emit();
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (!this.confirming()) this.requestClose();   // la boîte de confirmation gère elle-même son Échap
  }
}
