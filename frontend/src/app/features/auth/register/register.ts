import { Component, inject, signal } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { AuthService } from '../../../core/services/auth.service';
import { errorMessage } from '../../../core/utils/api-error';
import { Mascot } from '../../../shared/components/mascot/mascot';
import { FieldError } from '../../../shared/ui/field-error/field-error';

/** Vérifie que les deux mots de passe sont identiques. */
function passwordsMatch(group: AbstractControl): ValidationErrors | null {
  return group.get('password')?.value === group.get('confirm')?.value ? null : { mismatch: true };
}

/** Page d'inscription : POST /auth/register renvoie directement un jeton (le parent est connecté). */
@Component({
  selector: 'app-register',
  imports: [ReactiveFormsModule, RouterLink, Mascot, FieldError],
  templateUrl: './register.html',
})
export class Register {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly loading = signal(false);
  protected readonly error = signal('');
  /** Vrai dès le premier clic sur « Créer mon compte » : les messages des champs manquants apparaissent. */
  protected readonly submitted = signal(false);

  protected readonly form = this.fb.nonNullable.group(
    {
      email: ['', [Validators.required, Validators.email]],
      password: ['', [Validators.required, Validators.minLength(6)]],
      confirm: ['', Validators.required],
    },
    { validators: passwordsMatch },
  );

  protected submit(): void {
    this.submitted.set(true);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.loading.set(true);
    this.error.set('');
    const { email, password } = this.form.getRawValue();
    this.auth.register(email, password)
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: () => this.router.navigate(['/app']),
        error: err => this.error.set(errorMessage(err, { 409: 'Cet email est déjà utilisé.' })),
      });
  }
}
