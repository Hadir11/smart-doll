import { ChangeDetectionStrategy, Component, inject, output, signal } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { finalize } from 'rxjs';
import { ProfileService } from '../../../core/services/profile.service';
import { ToastService } from '../../../core/services/toast.service';
import { errorMessage } from '../../../core/utils/api-error';
import { DollFace } from '../doll-face/doll-face';
import { FieldError } from '../field-error/field-error';
import { Modal } from '../modal/modal';

/** Le nom ne doit pas être fait uniquement d'espaces. */
function notBlank(control: AbstractControl): ValidationErrors | null {
  return String(control.value ?? '').trim() === '' ? { blank: true } : null;
}

/**
 * Fenêtre de bienvenue « Donnez un nom à votre poupée », montrée une seule fois à un nouveau parent (voir MainLayout).
 * Elle peut être ignorée (« Plus tard », croix ou Échap) : la poupée reste alors « Smart Doll »
 * et le nom pourra être choisi plus tard dans Paramètres. Dans les deux cas, la question n'est plus reposée.
 * `closed` est émis dès que la fenêtre doit disparaître.
 */
@Component({
  selector: 'app-doll-name-dialog',
  imports: [DollFace, FieldError, Modal, ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-modal title="Bienvenue sur Smart Doll !" widthClass="max-w-md" (closed)="skip()">
      <div class="flex flex-col items-center text-center">
        <span class="flex h-24 w-24 items-center justify-center rounded-full bg-primary-soft ring-4 ring-primary/20">
          <app-doll-face mood="wink" [size]="76" />
        </span>
        <p class="mt-3 text-base font-extrabold text-primary">Votre poupée est ravie de vous rencontrer !</p>
        <p class="page-intro mt-1">
          Donnez-lui un nom : comment voulez-vous l’appeler ? Il s’affichera dans l’application,
          et vous pourrez le changer à tout moment dans les Paramètres.
        </p>
      </div>

      <form [formGroup]="form" (ngSubmit)="save()" class="mt-5 space-y-4">
        <div>
          <label class="field-label" for="doll-name">Nom de la poupée</label>
          <input id="doll-name" formControlName="name" maxlength="30" autocomplete="off" class="field-input" placeholder="Luna" />
          <app-field-error [control]="form.controls.name" [show]="submitted()"
            [messages]="{ required: 'Saisissez un nom, ou choisissez « Plus tard ».', blank: 'Saisissez un nom, ou choisissez « Plus tard ».', maxlength: 'Le nom ne peut pas dépasser 30 caractères.' }" />
        </div>

        @if (error()) {
          <p class="alert-error" role="alert">{{ error() }}</p>
        }

        <div class="flex justify-end gap-2">
          <button type="button" (click)="skip()" [disabled]="saving()" class="btn btn-line">Plus tard</button>
          <button type="submit" [disabled]="saving()" class="btn btn-fill">{{ saving() ? 'Enregistrement…' : 'Valider' }}</button>
        </div>
      </form>
    </app-modal>
  `,
})
export class DollNameDialog {
  private readonly fb = inject(FormBuilder);
  private readonly profile = inject(ProfileService);
  private readonly toast = inject(ToastService);

  readonly closed = output<void>();

  protected readonly saving = signal(false);
  protected readonly error = signal('');
  /** Vrai dès le premier clic sur « Valider » : le message du champ vide apparaît. */
  protected readonly submitted = signal(false);

  protected readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(30), notBlank]],
  });

  protected save(): void {
    this.submitted.set(true);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const name = this.form.getRawValue().name.trim();
    this.saving.set(true);
    this.error.set('');
    this.profile.setDollName(name)
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: () => {
          this.toast.show(`Votre poupée s’appelle ${name} !`);
          this.closed.emit();
        },
        error: err => this.error.set(errorMessage(err)),
      });
  }

  /** « Plus tard » : la fenêtre se ferme tout de suite ; on retient en arrière-plan qu'elle a été vue. */
  protected skip(): void {
    if (this.saving()) return;
    this.profile.setDollName(null).subscribe({
      error: err => this.toast.show(errorMessage(err), 'error'),
    });
    this.closed.emit();
  }
}
