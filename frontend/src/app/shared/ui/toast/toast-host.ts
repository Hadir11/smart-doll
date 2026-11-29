import { Component, inject } from '@angular/core';
import { ToastService } from '../../../core/services/toast.service';
import { Icon } from '../icon/icon';

/** Zone d'affichage des toasts (placée une seule fois dans le layout). aria-live annonce le message aux lecteurs d'écran. */
@Component({
  selector: 'app-toast-host',
  imports: [Icon],
  template: `
    <div class="pointer-events-none fixed bottom-4 left-4 right-4 z-50 sm:left-auto flex flex-col gap-2" aria-live="polite">
      @for (t of toasts.toasts(); track t.id) {
        <div class="pointer-events-auto flex items-center gap-2 rounded-2xl px-4 py-3 text-sm font-bold text-white shadow-pop"
             [class]="t.kind === 'success' ? 'bg-navy' : 'bg-danger-ink'">
          <app-icon [name]="t.kind === 'success' ? 'check' : 'alert'" [size]="18" />
          {{ t.text }}
        </div>
      }
    </div>
  `,
})
export class ToastHost {
  protected readonly toasts = inject(ToastService);
}
