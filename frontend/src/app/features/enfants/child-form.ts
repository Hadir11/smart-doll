import { ChangeDetectionStrategy, Component, OnInit, inject, input, output, signal } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { environment } from '../../../environments/environment';
import { Child, ChildInput } from '../../core/models/api.models';
import { FieldError } from '../../shared/ui/field-error/field-error';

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
  imports: [ReactiveFormsModule, FieldError],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form [formGroup]="form" (ngSubmit)="submit()" class="space-y-4">
      <p class="text-xs text-muted"><span class="req" aria-hidden="true">*</span> Champ obligatoire</p>

      <div>
        <label class="field-label" for="child-name">Prénom (ou surnom) que la poupée utilisera <span class="req" aria-hidden="true">*</span></label>
        <input id="child-name" formControlName="name" maxlength="40" class="field-input" placeholder="Lina" aria-required="true" />
        <app-field-error [control]="form.controls.name" [show]="submitted()"
          [messages]="{ required: 'Le prénom est obligatoire (1 à 40 caractères).', blank: 'Le prénom est obligatoire (1 à 40 caractères).', maxlength: 'Le prénom ne peut pas dépasser 40 caractères.' }" />
      </div>

      <div>
        <label class="field-label" for="child-age">Âge (facultatif)</label>
        <input id="child-age" type="number" formControlName="age" class="field-input" placeholder="6" />
        <app-field-error [control]="form.controls.age" [show]="submitted()"
          [messages]="{ min: 'L’âge doit être un nombre entier entre 1 et 18.', max: 'L’âge doit être un nombre entier entre 1 et 18.', pattern: 'L’âge doit être un nombre entier entre 1 et 18.' }" />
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

  /** Vrai dès le premier clic sur « Enregistrer » : les messages des champs manquants apparaissent. */
  protected readonly submitted = signal(false);

  protected readonly form = this.fb.group({
    name: this.fb.nonNullable.control('', [
      Validators.required, 
      Validators.maxLength(40), 
      notBlank]),
    age: this.fb.control<number | null>(null, [
      Validators.min(1), 
      Validators.max(18), 
      Validators.pattern(/^\d+$/)]), //ensures only integers are accepted
  });

  ngOnInit(): void {
    const c = this.child();
    if (c) this.form.setValue({ name: c.name, age: c.age });
  }

  protected submit(): void {
    this.submitted.set(true);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { name, age } = this.form.getRawValue();
    const ageValue = age === null || (age as unknown) === '' ? null : Number(age);
    this.saved.emit({ name: name.trim(), age: ageValue, doll_id: environment.dollId });
  }
}
