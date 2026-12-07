import { ChangeDetectionStrategy, Component, ElementRef, HostListener, computed, inject, input, output, signal } from '@angular/core';
import { Child, Topic } from '../../../core/models/api.models';
import { highlight, searchLessons } from '../../../core/utils/search';
import { Avatar } from '../avatar/avatar';
import { Icon } from '../icon/icon';

/** Le parent a cliqué sur un enfant d'un résultat : sa copie de la leçon. */
export interface LessonPick {
  childId: number;
  topicId: number;
}

/**
 * Recherche de leçons « en direct » : à chaque lettre tapée, les leçons dont le titre contient la saisie
 * s'affichent avec le texte trouvé surligné, et dessous les enfants à qui chaque leçon est affectée.
 * Cherche dans les leçons de TOUS les enfants. Un clic sur un enfant émet `picked`, la page décide quoi en faire.
 */
@Component({
  selector: 'app-lesson-search',
  host: { class: 'block' },   // sinon l'espacement vertical du parent (space-y) ne s'applique pas à un élément inline
  imports: [Avatar, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="relative">
      <label class="sr-only" for="lesson-search">Rechercher une leçon</label>
      <div class="relative">
        <span class="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"><app-icon name="search" [size]="18" /></span>
        <input id="lesson-search" type="text" autocomplete="off" class="field-input !pl-10 !pr-11"
               placeholder="Rechercher une leçon…" [value]="query()"
               (input)="onInput($any($event.target).value)" (focus)="open.set(true)" />
        @if (query()) {
          <button type="button" (click)="clear()" aria-label="Effacer la recherche"
                  class="absolute right-1 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full text-muted hover:bg-primary-soft">
            <app-icon name="close" [size]="16" />
          </button>
        }
      </div>

      @if (showResults()) {
        <div class="absolute inset-x-0 top-full z-30 mt-2 max-h-80 overflow-y-auto rounded-card bg-white p-2 shadow-pop ring-1 ring-line"
             role="region" aria-label="Résultats de la recherche">
          <p class="sr-only" role="status">{{ hits().length }} leçon{{ hits().length > 1 ? 's' : '' }} trouvée{{ hits().length > 1 ? 's' : '' }}</p>
          @if (hits().length === 0) {
            <p class="px-3 py-3 text-sm text-muted">Aucune leçon ne contient « {{ query().trim() }} ».</p>
          } @else {
            <ul class="divide-y divide-line/60">
              @for (h of hits(); track h.title) {
                <li class="px-3 py-2.5">
                  <p class="font-extrabold text-navy">
                    @for (seg of segments(h.title); track $index) {
                      @if (seg.match) { <mark class="rounded bg-amber/40 px-0.5 text-inherit">{{ seg.text }}</mark> } @else { {{ seg.text }} }
                    }
                  </p>
                  <p class="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs text-muted">
                    <span>Affectée à :</span>
                    @for (c of h.children; track c.topicId) {
                      <button type="button" (click)="pick(c.child.id, c.topicId)"
                              class="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-primary-soft py-0.5 pl-1 pr-3 text-xs font-bold text-navy transition-colors hover:bg-primary/20 focus-visible:outline-2 focus-visible:outline-primary"
                              [attr.aria-label]="'Voir la leçon ' + h.title + ' de ' + c.child.name + (c.active ? '' : ' (inactive)')">
                        <app-avatar [name]="c.child.name" [childId]="c.child.id" [size]="22" />
                        {{ c.child.name }}@if (!c.active) { <span class="font-semibold text-muted">· inactive</span> }
                      </button>
                    }
                  </p>
                </li>
              }
            </ul>
          }
        </div>
      }
    </div>
  `,
})
export class LessonSearch {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  /** Toutes les leçons du parent (de tous les enfants). */
  readonly topics = input.required<Topic[]>();
  readonly children = input.required<Child[]>();
  readonly picked = output<LessonPick>();

  protected readonly query = signal('');
  protected readonly open = signal(false);
  protected readonly hits = computed(() => searchLessons(this.topics(), this.children(), this.query()));
  protected readonly showResults = computed(() => this.open() && this.query().trim() !== '');

  protected segments(title: string) {
    return highlight(title, this.query());
  }

  protected onInput(value: string): void {
    this.query.set(value);
    this.open.set(true);
  }

  protected clear(): void {
    this.query.set('');
    this.open.set(false);
  }

  protected pick(childId: number, topicId: number): void {
    this.open.set(false);
    this.picked.emit({ childId, topicId });
  }

  /** Un clic en dehors de la recherche ferme la liste (la saisie reste). */
  @HostListener('document:click', ['$event'])
  onDocumentClick(e: Event): void {
    if (this.open() && !this.host.nativeElement.contains(e.target as Node)) this.open.set(false);
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.open.set(false);
  }
}
