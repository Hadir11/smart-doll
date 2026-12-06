import { ChangeDetectionStrategy, Component, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Child, Topic, TopicInput } from '../../core/models/api.models';
import { Avatar } from '../../shared/ui/avatar/avatar';
import { ChildPicker } from '../../shared/ui/child-picker/child-picker';
import { FieldError } from '../../shared/ui/field-error/field-error';
import { notBlank } from '../enfants/child-form';

/** Ce que le formulaire envoie : le contenu de la leçon et les enfants concernés (un seul à la modification). */
export interface TopicSubmit {
  body: TopicInput;
  childIds: number[];
}

/** Suggestions de matière (le champ reste libre : on peut écrire autre chose). */
export const SUBJECT_SUGGESTIONS = ['math', 'lecture', 'sciences'];

/** Formulaire d'une leçon : titre, matière (texte libre avec suggestions), contenu et état actif. */
@Component({
  selector: 'app-topic-form',
  imports: [ReactiveFormsModule, Avatar, ChildPicker, FieldError],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form [formGroup]="form" (ngSubmit)="submit()" class="space-y-4">
      <p class="text-xs text-muted"><span class="req" aria-hidden="true">*</span> Champ obligatoire</p>

      <!-- Enfant concerné : cartes à la création, simple rappel à la modification (l'historique reste lié à l'enfant) -->
      <div>
        <span class="field-label">Pour quel(s) enfant(s) ?@if (!topic()) { <span class="req" aria-hidden="true">*</span> }</span>
        @if (topic(); as t) {
          @if (owner(); as o) {
            <p class="flex min-h-11 items-center gap-2 rounded-2xl bg-primary-soft px-3 py-2 text-sm font-bold text-navy">
              <app-avatar [name]="o.name" [childId]="o.id" [size]="28" /> {{ o.name }}
            </p>
          }
        } @else {
          <app-child-picker [children]="children()" [multiple]="true" [(selected)]="childIds" label="Enfants concernés par la leçon" />
          @if (childMissing()) { <p class="field-error" role="alert">Choisissez au moins un enfant.</p> }
          @else if (childIds().length > 1) {
            <p class="mt-2 text-xs text-muted">Une leçon sera créée pour chacun des {{ childIds().length }} enfants. Leur progression restera séparée.</p>
          }
        }
      </div>

      <div>
        <label class="field-label" for="topic-title">Titre <span class="req" aria-hidden="true">*</span></label>
        <input id="topic-title" formControlName="title" class="field-input" placeholder="Les additions" aria-required="true" />
        <app-field-error [control]="form.controls.title" [show]="submitted()"
          [messages]="{ required: 'Le titre est obligatoire.', blank: 'Le titre est obligatoire.' }" />
      </div>

      <div>
        <label class="field-label" for="topic-subject">Matière</label>
        <input id="topic-subject" formControlName="subject" list="subject-suggestions" class="field-input" placeholder="math, lecture, sciences…" />
        <datalist id="subject-suggestions">
          @for (s of suggestions; track s) { <option [value]="s"></option> }
        </datalist>
      </div>

      <div>
        <label class="field-label" for="topic-content">Contenu de la leçon (ce que la poupée doit enseigner) <span class="req" aria-hidden="true">*</span></label>
        <textarea id="topic-content" formControlName="content" rows="5" class="field-input h-auto py-2.5" aria-required="true"
                  placeholder="Additions simples avec des nombres de 1 à 10…"></textarea>
        <app-field-error [control]="form.controls.content" [show]="submitted()"
          [messages]="{ required: 'Le contenu est obligatoire.', blank: 'Le contenu est obligatoire.' }" />
      </div>

      <label class="flex min-h-11 items-center gap-2 text-sm font-semibold text-navy">
        <input type="checkbox" formControlName="active" class="accent-primary" /> Leçon active (proposée pour démarrer)
      </label>

      @if (error()) {
        <p class="alert-error" role="alert">{{ error() }}</p>
      }

      <div class="flex justify-end gap-2">
        <button type="button" (click)="cancelled.emit()" class="btn btn-line">Annuler</button>
        <button type="submit" [disabled]="saving()" class="btn btn-fill">
          {{ saving() ? 'Enregistrement…' : (childIds().length > 1 && !topic() ? 'Enregistrer pour ' + childIds().length + ' enfants' : 'Enregistrer') }}
        </button>
      </div>
    </form>
  `,
})
export class TopicForm implements OnInit {
  private readonly fb = inject(FormBuilder);

  readonly topic = input<Topic | null>(null);   // null = nouvelle leçon
  readonly children = input<Child[]>([]);
  /** Enfant présélectionné à la création (celui choisi dans l'en-tête). */
  readonly defaultChildId = input<number | null>(null);
  readonly saving = input(false);
  readonly error = input('');
  readonly saved = output<TopicSubmit>();
  readonly cancelled = output<void>();

  protected readonly suggestions = SUBJECT_SUGGESTIONS;
  protected readonly form = this.fb.nonNullable.group({
    title: ['', [Validators.required, notBlank]],
    subject: [''],
    content: ['', [Validators.required, notBlank]],
    active: [true],
  });

  protected readonly childIds = signal<number[]>([]);
  /** Vrai dès le premier clic sur « Enregistrer » : les messages des champs manquants apparaissent. */
  protected readonly submitted = signal(false);
  /** À la création, il faut au moins un enfant ; le message disparaît dès qu'on en choisit un. */
  protected readonly childMissing = computed(() => this.submitted() && !this.topic() && this.childIds().length === 0);
  protected readonly owner = computed(() => this.children().find(c => c.id === this.topic()?.child_id) ?? null);

  ngOnInit(): void {
    const ids = this.children().map(c => c.id);
    const wanted = this.defaultChildId();
    const first = wanted !== null && ids.includes(wanted) ? wanted : ids[0];
    this.childIds.set(first === undefined ? [] : [first]);
    const t = this.topic();
    if (t) this.form.setValue({ title: t.title, subject: t.subject ?? '', content: t.content ?? '', active: t.active });
  }

  protected submit(): void {
    this.submitted.set(true);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const t = this.topic();
    const childIds = t ? [t.child_id] : this.childIds();
    if (childIds.length === 0) return;
    const v = this.form.getRawValue();
    this.saved.emit({
      body: { title: v.title.trim(), subject: v.subject.trim() || null, content: v.content.trim(), active: v.active },
      childIds,
    });
  }
}
