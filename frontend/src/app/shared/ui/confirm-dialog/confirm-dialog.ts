import { Component, HostListener, input, output } from '@angular/core';

/**
 * Boîte de confirmation. Le parent l'affiche avec @if et écoute (confirmed) / (cancelled).
 * Accessible : role="dialog", aria-modal, Échap pour annuler, le bouton d'annulation a le focus au départ.
 */
@Component({
  selector: 'app-confirm-dialog',
  template: `
    <div class="fixed inset-0 z-50 flex items-center justify-center bg-navy/50 p-4" (click)="cancelled.emit()">
      <div role="dialog" aria-modal="true" [attr.aria-label]="title()"
           class="w-full max-w-sm rounded-card bg-white p-6 shadow-pop" (click)="$event.stopPropagation()">
        <h2 class="text-lg font-extrabold text-navy">{{ title() }}</h2>
        <p class="mt-2 text-sm text-ink">{{ message() }}</p>
        <div class="mt-5 flex justify-end gap-2">
          <button type="button" autofocus (click)="cancelled.emit()"
                  class="btn btn-line !border-line !text-navy">{{ cancelLabel() }}</button>
          <button type="button" (click)="confirmed.emit()"
                  class="btn text-white"
                  [class]="danger() ? 'bg-danger-ink hover:opacity-90' : 'btn-fill'">{{ confirmLabel() }}</button>
        </div>
      </div>
    </div>
  `,
})
export class ConfirmDialog {
  readonly title = input.required<string>();
  readonly message = input.required<string>();
  readonly confirmLabel = input('Confirmer');
  /** Texte du bouton qui ferme la boîte sans rien faire. */
  readonly cancelLabel = input('Annuler');
  readonly danger = input(false);
  readonly confirmed = output<void>();
  readonly cancelled = output<void>();

  @HostListener('document:keydown.escape')
  onEscape(): void { this.cancelled.emit(); }
}
