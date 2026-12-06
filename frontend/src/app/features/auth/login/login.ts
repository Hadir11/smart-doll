import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { AuthService } from '../../../core/services/auth.service';
import { errorMessage } from '../../../core/utils/api-error';
import { Mascot } from '../../../shared/components/mascot/mascot';
import { FieldError } from '../../../shared/ui/field-error/field-error';

/** Page de connexion : formulaire réactif branché sur POST /auth/login. */
@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, RouterLink, Mascot, FieldError],
  templateUrl: './login.html',
})
export class Login {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly loading = signal(false);
  protected readonly error = signal('');
  /** Vrai dès le premier clic sur « Se connecter » : les messages des champs manquants apparaissent. */
  protected readonly submitted = signal(false);

  protected readonly form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required],
  });

  protected submit(): void {
    this.submitted.set(true);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.loading.set(true);
    this.error.set('');
    const { email, password } = this.form.getRawValue();
    this.auth.login(email, password)
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: () => this.router.navigate(['/app']),
        error: err => this.error.set(errorMessage(err, { 401: 'Email ou mot de passe incorrect.' })),
      });
  }
}
