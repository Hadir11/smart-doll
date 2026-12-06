import { ChangeDetectionStrategy, Component, computed, input, model } from '@angular/core';
import { Child } from '../../../core/models/api.models';
import { Avatar } from '../avatar/avatar';
import { Icon } from '../icon/icon';
import { ScrollRow } from '../scroll-row/scroll-row';

/**
 * Choix d'enfant(s) sous forme de cartes côte à côte, sur une seule rangée qui défile (flèches) quand il y en a beaucoup :
 *   <app-child-picker [children]="list" [(selected)]="ids" />                 une seule sélection
 *   <app-child-picker [children]="list" [multiple]="true" [(selected)]="ids" /> sélection multiple + « Tous »
 * Boutons radio (une sélection) ou cases à cocher (plusieurs) pour le clavier et les lecteurs d'écran.
 */
@Component({
  selector: 'app-child-picker',
  imports: [Avatar, Icon, ScrollRow],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (multiple() && children().length > 1) {
      <div class="mb-2 flex justify-end">
        <button type="button" (click)="toggleAll()" class="min-h-11 px-2 text-sm font-bold text-primary underline">
          {{ allSelected() ? 'Tout désélectionner' : 'Tous les enfants' }}
        </button>
      </div>
    }
    <app-scroll-row>
    <div [attr.role]="multiple() ? 'group' : 'radiogroup'" [attr.aria-label]="label()" class="flex w-max min-w-full gap-2">
      @for (c of children(); track c.id) {
        <button type="button" [attr.role]="multiple() ? 'checkbox' : 'radio'" [attr.aria-checked]="isOn(c.id)" (click)="pick(c.id)"
                class="relative flex min-h-16 w-36 shrink-0 flex-col items-center gap-1 rounded-card border-2 px-2 py-3 text-center transition-all hover:-translate-y-0.5 hover:shadow-card focus-visible:outline-2 focus-visible:outline-primary"
                [class.border-primary]="isOn(c.id)" [class.bg-primary-soft]="isOn(c.id)" [class.bg-white]="!isOn(c.id)" [class.border-line]="!isOn(c.id)">
          @if (isOn(c.id)) {
            <span class="absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-primary text-white">
              <app-icon name="check" [size]="12" />
            </span>
          }
          <app-avatar [name]="c.name" [childId]="c.id" [size]="40" />
          <span class="max-w-full truncate text-sm font-bold text-navy">{{ c.name }}</span>
          <span class="text-[11px] text-muted">{{ c.age === null ? 'âge non précisé' : c.age + ' ans' }}</span>
        </button>
      }
    </div>
    </app-scroll-row>
  `,
})
export class ChildPicker {
  readonly children = input.required<Child[]>();
  /** Identifiants des enfants choisis (un seul en mode simple). */
  readonly selected = model<number[]>([]);
  readonly multiple = input(false);
  readonly label = input('Choisir un enfant');

  protected readonly allSelected = computed(() =>
    this.children().length > 0 && this.children().every(c => this.selected().includes(c.id)));

  protected isOn(id: number): boolean {
    return this.selected().includes(id);
  }

  protected pick(id: number): void {
    if (!this.multiple()) {
      this.selected.set([id]);
    } else {
      this.selected.update(ids => (ids.includes(id) ? ids.filter(x => x !== id) : [...ids, id]));
    }
  }

  protected toggleAll(): void {
    this.selected.set(this.allSelected() ? [] : this.children().map(c => c.id));
  }
}
