import { Component, ElementRef, HostListener, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SelectedChildService } from '../../../core/services/selected-child.service';
import { Avatar } from '../../ui/avatar/avatar';
import { Icon } from '../../ui/icon/icon';

/**
 * Sélecteur d'enfant de l'en-tête. Il lit et écrit dans SelectedChildService :
 * toutes les pages voient donc le changement immédiatement.
 */
@Component({
  selector: 'app-child-selector',
  imports: [RouterLink, Avatar, Icon],
  template: `
    @if (selected.selectedChild(); as child) {
      <div class="relative">
        <button type="button" (click)="toggle()"
                class="flex min-h-11 items-center gap-2 rounded-full border-2 border-line bg-white py-1 pl-1 pr-3 transition-colors hover:bg-primary-soft"
                aria-haspopup="listbox" [attr.aria-expanded]="open()" aria-label="Choisir un enfant">
          <app-avatar [name]="child.name" [childId]="child.id" [size]="32" />
          <span class="text-left text-sm leading-tight">
            <span class="block font-bold text-navy">{{ child.name }}</span>
            <span class="block text-[11px] text-muted">{{ child.age === null ? 'âge non précisé' : child.age + ' ans' }}</span>
          </span>
          <app-icon name="chevron-down" [size]="16" />
        </button>

        @if (open()) {
          <ul role="listbox" aria-label="Enfants"
              class="absolute right-0 z-30 mt-2 w-56 rounded-card border border-line bg-white p-1.5 shadow-pop">
            @for (c of selected.children(); track c.id) {
              <li role="option" [attr.aria-selected]="c.id === child.id">
                <button type="button" (click)="choose(c.id)"
                        class="flex min-h-11 w-full items-center gap-2 rounded-2xl px-2 py-2 text-left text-sm hover:bg-surface"
                        [class.bg-primary-soft]="c.id === child.id">
                  <app-avatar [name]="c.name" [childId]="c.id" [size]="28" />
                  <span class="font-semibold text-navy">{{ c.name }}</span>
                  <span class="ml-auto text-xs text-muted">{{ c.age === null ? '' : c.age + ' ans' }}</span>
                </button>
              </li>
            }
          </ul>
        }
      </div>
    } @else {
      <a routerLink="/app/enfants"
         class="btn btn-line">
        Ajouter un enfant
      </a>
    }
  `,
})
export class ChildSelector {
  protected readonly selected = inject(SelectedChildService);
  private readonly host = inject(ElementRef<HTMLElement>);

  protected readonly open = signal(false);

  protected toggle(): void { this.open.update(v => !v); }

  protected choose(id: number): void {
    this.selected.select(id);
    this.open.set(false);
  }

  // Un clic en dehors du composant, ou la touche Échap, ferme la liste
  @HostListener('document:click', ['$event'])
  onDocumentClick(e: Event): void {
    if (!this.host.nativeElement.contains(e.target)) this.open.set(false);
  }

  @HostListener('document:keydown.escape')
  onEscape(): void { this.open.set(false); }
}
