import { ChangeDetectionStrategy, Component, computed, effect, input, model } from '@angular/core';
import { pageCount, pageWindow } from '../../../core/utils/paginate';

/**
 * Pagination réutilisable. Liaison double sens : <app-pagination [total]="n" [pageSize]="6" [(page)]="page" />
 * Rien n'est affiché s'il n'y a qu'une seule page.
 */
@Component({
  selector: 'app-pagination',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (count() > 1) {
      <nav class="flex flex-wrap items-center justify-between gap-3" aria-label="Pagination">
        <p class="text-xs text-muted" aria-live="polite">{{ from() }}–{{ to() }} sur {{ total() }}</p>
        <div class="flex items-center gap-1">
          <button type="button" class="page-btn" aria-label="Page précédente"
                  [disabled]="page() <= 1" (click)="go(page() - 1)">‹</button>
          @for (p of window(); track $index) {
            @if (p === null) {
              <span class="px-1 text-muted" aria-hidden="true">…</span>
            } @else {
              <button type="button" class="page-btn" [class.page-btn-active]="p === page()"
                      [attr.aria-label]="'Page ' + p" [attr.aria-current]="p === page() ? 'page' : null"
                      (click)="go(p)">{{ p }}</button>
            }
          }
          <button type="button" class="page-btn" aria-label="Page suivante"
                  [disabled]="page() >= count()" (click)="go(page() + 1)">›</button>
        </div>
      </nav>
    }
  `,
})
export class Pagination {
  readonly total = input.required<number>();
  readonly pageSize = input(6);
  readonly page = model(1);

  protected readonly count = computed(() => pageCount(this.total(), this.pageSize()));
  protected readonly window = computed(() => pageWindow(this.page(), this.count()));
  protected readonly from = computed(() => (this.page() - 1) * this.pageSize() + 1);
  protected readonly to = computed(() => Math.min(this.page() * this.pageSize(), this.total()));

  constructor() {
    // La liste a rétréci (suppression, filtre) : on revient à la dernière page existante.
    effect(() => {
      if (this.page() > this.count()) this.page.set(this.count());
    });
  }

  protected go(p: number): void {
    this.page.set(Math.min(Math.max(1, p), this.count()));
  }
}
