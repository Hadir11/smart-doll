import { Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Mascot } from '../../components/mascot/mascot';

/** État vide : la mascotte, un message utile (jamais une erreur) et, si besoin, un bouton ou un lien d'action. */
@Component({
  selector: 'app-empty-state',
  imports: [Mascot, RouterLink],
  template: `
    <div class="flex flex-col items-center gap-2 rounded-card border-2 border-dashed border-line bg-white p-8 text-center">
      <span class="flex h-28 w-28 items-center justify-center rounded-full bg-primary-soft">
        <app-mascot [size]="84" />
      </span>
      <p class="text-lg font-extrabold text-navy">{{ title() }}</p>
      @if (message()) { <p class="max-w-md text-sm text-muted">{{ message() }}</p> }
      @if (actionLabel()) {
        @if (actionLink()) {
          <a [routerLink]="actionLink()" class="btn btn-fill mt-2">{{ actionLabel() }}</a>
        } @else {
          <button type="button" (click)="action.emit()" class="btn btn-fill mt-2">{{ actionLabel() }}</button>
        }
      }
    </div>
  `,
})
export class EmptyState {
  readonly title = input.required<string>();
  readonly message = input('');
  readonly actionLabel = input('');
  readonly actionLink = input('');
  readonly action = output<void>();
}
