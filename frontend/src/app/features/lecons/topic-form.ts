import { ChangeDetectionStrategy, Component, OnInit, inject, input, output } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Topic, TopicInput } from '../../core/models/api.models';
import { notBlank } from '../enfants/child-form';

/** Suggestions de matière (le champ reste libre : on peut écrire autre chose). */
export const SUBJECT_SUGGESTIONS = ['math', 'lecture', 'sciences'];

/** Formulaire d'une leçon : titre, matière (texte libre avec suggestions), contenu et état actif. */
@Component({
  selector: 'app-topic-form',
  imports: [ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form [formGroup]="form" (ngSubmit)="submit()" class="card space-y-4">
      <h2 class="card-title">{{ topic() ? 'Modifier la leçon' : 'Ajouter une leçon' }}</h2>

      <div>
        <label class="field-label" for="topic-title">Titre</label>
        <input id="topic-title" formControlName="title" class="field-input" placeholder="Les additions" />
        @if (form.controls.title.touched && form.controls.title.invalid) {
          <p class="field-error">Le titre est obligatoire.</p>
        }
      </div>

      <div>
        <label class="field-label" for="topic-subject">Matière</label>
        <input id="topic-subject" formControlName="subject" list="subject-suggestions" class="field-input" placeholder="math, lecture, sciences…" />
        <datalist id="subject-suggestions">
          @for (s of suggestions; track s) { <option [value]="s"></option> }
        </datalist>
      </div>

      <div>
        <label class="field-label" for="topic-content">Contenu de la leçon (ce que la poupée doit enseigner)</label>
        <textarea id="topic-content" formControlName="content" rows="5" class="field-input h-auto py-2.5"
                  placeholder="Additions simples avec des nombres de 1 à 10…"></textarea>
        @if (form.controls.content.touched && form.controls.content.invalid) {
          <p class="field-error">Le contenu est obligatoire.</p>
        }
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
          {{ saving() ? 'Enregistrement…' : 'Enregistrer' }}
        </button>
      </div>
    </form>
  `,
})
export class TopicForm implements OnInit {
  private readonly fb = inject(FormBuilder);

  readonly topic = input<Topic | null>(null);   // null = nouvelle leçon
  readonly saving = input(false);
  readonly error = input('');
  readonly saved = output<TopicInput>();
  readonly cancelled = output<void>();

  protected readonly suggestions = SUBJECT_SUGGESTIONS;
  protected readonly form = this.fb.nonNullable.group({
    title: ['', [Validators.required, notBlank]],
    subject: [''],
    content: ['', [Validators.required, notBlank]],
    active: [true],
  });

  ngOnInit(): void {
    const t = this.topic();
    if (t) this.form.setValue({ title: t.title, subject: t.subject ?? '', content: t.content ?? '', active: t.active });
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    this.saved.emit({ title: v.title.trim(), subject: v.subject.trim() || null, content: v.content.trim(), active: v.active });
  }
}
