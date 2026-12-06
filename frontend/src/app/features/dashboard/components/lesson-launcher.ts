import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { Child, DollStatus, Topic } from '../../../core/models/api.models';
import { ChildPicker } from '../../../shared/ui/child-picker/child-picker';
import { Icon } from '../../../shared/ui/icon/icon';
import { ScrollRow } from '../../../shared/ui/scroll-row/scroll-row';

export interface StartRequest {
  childId: number;
  topicId: number;
}

/**
 * Démarrer ou arrêter une leçon, en deux étapes : 1) l'enfant, 2) une de SES leçons actives.
 * C'est le seul endroit du tableau de bord où l'on choisit un enfant : la liste des leçons en découle,
 * il n'y a donc jamais deux « enfants courants » qui se contredisent.
 * Le bouton Démarrer est désactivé si la poupée est hors ligne, déjà en leçon, ou en cours de démarrage.
 */
@Component({
  selector: 'app-lesson-launcher',
  imports: [ChildPicker, Icon, ScrollRow],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="card h-full" aria-label="Démarrer une leçon">
      <h2 class="card-title mb-3">Démarrer une leçon</h2>

      @if (topicsError()) {
        <p class="alert-error" role="alert">
          {{ topicsError() }}
          <button type="button" (click)="retry.emit()" class="ml-1 min-h-11 font-bold underline">Réessayer</button>
        </p>
      } @else if (children().length === 0) {
        <p class="page-intro">Aucun enfant enregistré. <button type="button" (click)="manageChildren.emit()" class="font-bold text-primary underline">Ajouter un enfant</button></p>
      } @else {
        <div class="space-y-4">
          <div>
            <span class="field-label">1. Pour quel enfant ?</span>
            <app-child-picker [children]="children()" [selected]="picked()" (selectedChange)="chosenChild.set($event[0] ?? null)"
                              label="Enfant qui va faire la leçon" />
          </div>

          <div>
            <span class="field-label">2. Quelle leçon ?</span>
            <!-- Une seule rangée qui défile (flèches), comme les enfants : la zone a toujours la même hauteur,
                 la carte ne change donc pas de taille selon le nombre de leçons ni quand on change d'enfant -->
            <div class="min-h-[4.5rem]">
              @if (child(); as c) {
                @if (activeTopics().length === 0) {
                  <p class="page-intro">
                    Aucune leçon active pour {{ c.name }}.
                    <button type="button" (click)="manageLessons.emit(c.id)" class="font-bold text-primary underline">Créer ou activer une leçon</button>
                  </p>
                } @else {
                  <app-scroll-row>
                  <div role="radiogroup" [attr.aria-label]="'Leçons de ' + c.name" class="flex w-max min-w-full gap-2">
                    @for (t of activeTopics(); track t.id) {
                      <button type="button" role="radio" [attr.aria-checked]="t.id === topicId()" (click)="chosenTopic.set(t.id)"
                              class="flex h-14 w-56 shrink-0 flex-col items-start overflow-hidden rounded-card border-2 px-3 py-2 text-left transition-colors hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-primary"
                              [class.border-primary]="t.id === topicId()" [class.bg-primary-soft]="t.id === topicId()"
                              [class.border-line]="t.id !== topicId()">
                        <span class="w-full truncate text-sm font-extrabold text-navy">{{ t.title }}</span>
                        @if (t.subject) { <span class="w-full truncate text-xs capitalize text-muted">{{ t.subject }}</span> }
                      </button>
                    }
                  </div>
                  </app-scroll-row>
                }
              } @else {
                <p class="page-intro">Choisissez d’abord un enfant.</p>
              }
            </div>
          </div>
        </div>

        <div class="mt-4 flex flex-wrap items-center gap-3">
          <button type="button" [disabled]="!canStart()" (click)="submit()"
                  class="btn btn-fill px-6">
            <app-icon name="play" [size]="16" /> {{ starting() ? 'Démarrage…' : 'Démarrer' }}
          </button>
          @if (showStop()) {
            <button type="button" [disabled]="stopping()" (click)="stopped.emit()"
                    class="btn btn-warn px-6">
              <app-icon name="stop" [size]="16" /> {{ stopping() ? 'Arrêt…' : 'Arrêter' }}
            </button>
          }
        </div>

        @if (hint(); as h) { <p class="mt-3 text-sm text-muted">{{ h }}</p> }
      }

      @if (error()) {
        <p class="alert-error mt-3" role="alert">{{ error() }}</p>
      }
    </section>
  `,
})
export class LessonLauncher {
  readonly children = input.required<Child[]>();
  /** Toutes les leçons du parent : chacune porte son child_id, on filtre ici. */
  readonly topics = input.required<Topic[]>();
  readonly status = input<DollStatus | null>(null);
  readonly starting = input(false);
  readonly stopping = input(false);
  /** Erreur de chargement des leçons (avec bouton « Réessayer »). */
  readonly topicsError = input('');
  readonly retry = output<void>();
  readonly error = input('');
  readonly errorStatus = input<number | null>(null);

  readonly started = output<StartRequest>();
  readonly stopped = output<void>();
  /** Demande d'aller gérer les leçons d'un enfant / ajouter un enfant (la page décide de la navigation). */
  readonly manageLessons = output<number>();
  readonly manageChildren = output<void>();

  protected readonly chosenChild = signal<number | null>(null);
  protected readonly chosenTopic = signal<number | null>(null);

  /** L'enfant est choisi explicitement ; s'il n'y en a qu'un, il est pris d'office. */
  protected readonly childId = computed(() => {
    const ids = this.children().map(c => c.id);
    const wanted = this.chosenChild();
    if (wanted !== null && ids.includes(wanted)) return wanted;
    return ids.length === 1 ? ids[0] : null;
  });
  protected readonly child = computed(() => this.children().find(c => c.id === this.childId()) ?? null);
  protected readonly picked = computed(() => (this.childId() === null ? [] : [this.childId() as number]));

  /** Leçons actives de l'enfant choisi UNIQUEMENT. */
  protected readonly activeTopics = computed(() => {
    const id = this.childId();
    return id === null ? [] : this.topics().filter(t => t.active && t.child_id === id);
  });
  /** La leçon choisie si elle appartient bien à cet enfant, sinon la première de sa liste. */
  protected readonly topicId = computed(() => {
    const ids = this.activeTopics().map(t => t.id);
    const wanted = this.chosenTopic();
    return wanted !== null && ids.includes(wanted) ? wanted : (ids[0] ?? null);
  });

  protected readonly busy = computed(() => !!this.status()?.session);
  protected readonly canStart = computed(() =>
    !!this.status()?.online && !this.busy() && !this.starting() && this.childId() !== null && this.topicId() !== null);
  /** Stop proposé pendant une leçon, et aussi après un 409 (poupée occupée). */
  protected readonly showStop = computed(() => this.busy() || this.starting() || this.errorStatus() === 409);

  protected readonly hint = computed(() => {
    const s = this.status();
    if (!s) return '';
    if (!s.online) return 'La poupée est hors ligne : impossible de démarrer.';
    if (s.session) return `Une leçon est déjà en cours (${s.session.child_name} — ${s.session.topic_title}).`;
    return '';
  });

  protected submit(): void {
    const childId = this.childId();
    const topicId = this.topicId();
    if (childId !== null && topicId !== null) this.started.emit({ childId, topicId });
  }
}
