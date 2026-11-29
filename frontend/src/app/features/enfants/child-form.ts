import { ChangeDetectionStrategy, Component, OnInit, inject, input, output } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { environment } from '../../../environments/environment';
import { Child, ChildInput } from '../../core/models/api.models';

/** Le prénom ne doit pas être fait uniquement d'espaces. */
export function notBlank(control: AbstractControl): ValidationErrors | null {
  return String(control.value ?? '').trim() === '' ? { blank: true } : null;
}

/**
 * Formulaire d'un enfant (ajout ou modification).
 * Il n'appelle pas l'API : il émet `saved` et la page décide quoi en faire.
 * Le champ doll_id n'est pas affiché : il est envoyé automatiquement (voir environment).
 */
@Component({
  selector: 'app-child-form',
  imports: [ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form [formGroup]="form" (ngSubmit)="submit()" class="card space-y-4">
      <h2 class="card-title">{{ child() ? 'Modifier l’enfant' : 'Ajouter un enfant' }}</h2>

      <div>
        <label class="field-label" for="child-name">Prénom (ou surnom) que la poupée utilisera</label>
        <input id="child-name" formControlName="name" maxlength="40" class="field-input" placeholder="Lina" />
        @if (form.controls.name.touched && form.controls.name.invalid) {
          <p class="field-error">Le prénom est obligatoire (1 à 40 caractères).</p>
        }
      </div>

      <div>
        <label class="field-label" for="child-age">Âge (facultatif)</label>
        <input id="child-age" type="number" formControlName="age" class="field-input" placeholder="6" />
        @if (form.controls.age.touched && form.controls.age.invalid) {
          <p class="field-error">L’âge doit être un nombre entier entre 1 et 18.</p>
        }
      </div>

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
export class ChildForm implements OnInit {
  private readonly fb = inject(FormBuilder);

  readonly child = input<Child | null>(null);   // null = nouvel enfant
  readonly saving = input(false);
  readonly error = input('');
  readonly saved = output<ChildInput>();
  readonly cancelled = output<void>();

  protected readonly form = this.fb.group({
    name: this.fb.nonNullable.control('', [Validators.required, Validators.maxLength(40), notBlank]),
    age: this.fb.control<number | null>(null, [Validators.min(1), Validators.max(18), Validators.pattern(/^\d+$/)]),
  });

  ngOnInit(): void {
    const c = this.child();
    if (c) this.form.setValue({ name: c.name, age: c.age });
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { name, age } = this.form.getRawValue();
    const ageValue = age === null || (age as unknown) === '' ? null : Number(age);
    this.saved.emit({ name: name.trim(), age: ageValue, doll_id: environment.dollId });
  }
}
