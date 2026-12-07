import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { finalize } from 'rxjs';
import { ProfileService } from '../../core/services/profile.service';
import { ToastService } from '../../core/services/toast.service';
import { errorMessage } from '../../core/utils/api-error';
import { shrinkToSquareJpeg } from '../../core/utils/image';
import { Avatar } from '../../shared/ui/avatar/avatar';
import { DollFace } from '../../shared/ui/doll-face/doll-face';
import { FieldError } from '../../shared/ui/field-error/field-error';
import { Icon } from '../../shared/ui/icon/icon';
import { Skeleton } from '../../shared/ui/skeleton/skeleton';

/** Téléphone facultatif : chiffres, espaces et + ( ) - . ; entre 6 et 15 chiffres (comme le backend). */
export function phoneValid(control: AbstractControl): ValidationErrors | null {
  const v = String(control.value ?? '').trim();
  if (v === '') return null;
  const digits = v.replace(/\D/g, '').length;
  return /^\+?[0-9 ().-]+$/.test(v) && digits >= 6 && digits <= 15 ? null : { phone: true };
}

/** Le nouveau mot de passe et sa confirmation doivent être identiques. */
export function newPasswordsMatch(group: AbstractControl): ValidationErrors | null {
  return group.get('newPassword')?.value === group.get('confirm')?.value ? null : { mismatch: true };
}

/**
 * Paramètres du compte du parent : photo, nom, téléphone, nom de la poupée, e-mail et mot de passe.
 * Quatre formulaires indépendants (un échec dans l'un ne touche pas les autres).
 * Changer l'e-mail ou le mot de passe demande le mot de passe actuel.
 */
@Component({
  selector: 'app-parametres',
  imports: [Avatar, DollFace, FieldError, Icon, ReactiveFormsModule, Skeleton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mx-auto max-w-3xl space-y-6">
      @if (api.error() && !api.profile()) {
        <div class="alert-error" role="alert">
          {{ api.error() }}
          <button type="button" (click)="api.load(true)" class="ml-2 font-bold underline">Réessayer</button>
        </div>
      } @else if (!api.profile()) {
        <app-skeleton [count]="3" [height]="140" />
      } @else {
        <!-- Profil : photo, nom, téléphone -->
        <section class="card" aria-labelledby="profil-title">
          <div class="flex flex-wrap items-center gap-5">
            <input #photoInput type="file" accept="image/*" class="hidden" tabindex="-1" aria-hidden="true" (change)="pickPhoto(photoInput)" />
            <button type="button" (click)="photoInput.click()" [disabled]="photoBusy()" aria-label="Changer ma photo"
                    class="relative shrink-0 rounded-full focus-visible:outline-2 focus-visible:outline-primary">
              <app-avatar [name]="displayName()" [src]="api.profile()?.avatar ?? null" [size]="96" />
              <span class="absolute -bottom-1 -right-1 flex h-9 w-9 items-center justify-center rounded-full bg-primary text-white ring-2 ring-white" aria-hidden="true">
                <app-icon name="camera" [size]="18" />
              </span>
            </button>
            <div class="min-w-0 flex-1">
              <h2 id="profil-title" class="card-title truncate">{{ displayName() }}</h2>
              <p class="truncate text-sm text-muted">{{ api.profile()?.email }}</p>
              @if (memberSince(); as since) { <p class="text-xs text-muted">Membre depuis le {{ since }}</p> }
              @if (api.profile()?.avatar) {
                <button type="button" (click)="removePhoto()" [disabled]="photoBusy()" class="min-h-11 text-xs font-bold text-muted underline hover:text-danger-ink">
                  Retirer la photo
                </button>
              }
            </div>
          </div>

          <form [formGroup]="profileForm" (ngSubmit)="saveProfile()" class="mt-5 space-y-4 border-t border-line pt-5">
            <div>
              <label class="field-label" for="p-name">Nom complet</label>
              <input id="p-name" formControlName="name" maxlength="60" autocomplete="name" class="field-input" placeholder="Salma Ben Ali" />
            </div>
            <div>
              <label class="field-label" for="p-phone">Numéro de téléphone</label>
              <input id="p-phone" type="tel" formControlName="phone" maxlength="25" autocomplete="tel" inputmode="tel" class="field-input" placeholder="+216 20 123 456" />
              <app-field-error [control]="profileForm.controls.phone" [show]="profileSubmitted()"
                [messages]="{ phone: 'Numéro invalide : 6 à 15 chiffres, avec éventuellement + ( ) - et espaces.' }" />
            </div>
            @if (profileError()) { <p class="alert-error" role="alert">{{ profileError() }}</p> }
            <div class="flex justify-end">
              <button type="submit" [disabled]="profileSaving()" class="btn btn-fill">{{ profileSaving() ? 'Enregistrement…' : 'Enregistrer' }}</button>
            </div>
          </form>
        </section>

        <!-- Nom de la poupée (facultatif : vide = « Smart Doll ») -->
        <section class="card" aria-labelledby="doll-title">
          <div class="mb-4 flex items-center gap-3">
            <span class="flex h-10 w-10 items-center justify-center rounded-2xl bg-primary-soft"><app-doll-face mood="awake" [size]="30" /></span>
            <div>
              <h2 id="doll-title" class="card-title">Ma poupée</h2>
              <p class="page-intro">Son nom s’affiche dans l’application. Sans nom, elle s’appelle « Smart Doll ».</p>
            </div>
          </div>
          <form [formGroup]="dollForm" (ngSubmit)="saveDollName()" class="space-y-4">
            <div>
              <label class="field-label" for="d-name">Nom de la poupée</label>
              <input id="d-name" formControlName="name" maxlength="30" autocomplete="off" class="field-input" placeholder="Smart Doll" />
              <app-field-error [control]="dollForm.controls.name" [show]="dollSubmitted()"
                [messages]="{ maxlength: 'Le nom ne peut pas dépasser 30 caractères.' }" />
            </div>
            @if (dollError()) { <p class="alert-error" role="alert">{{ dollError() }}</p> }
            <div class="flex flex-wrap justify-end gap-2">
              @if (api.dollName()) {
                <button type="button" (click)="removeDollName()" [disabled]="dollSaving()" class="btn btn-line">Retirer le nom</button>
              }
              <button type="submit" [disabled]="dollSaving()" class="btn btn-fill">{{ dollSaving() ? 'Enregistrement…' : 'Enregistrer' }}</button>
            </div>
          </form>
        </section>

        <!-- E-mail -->
        <section class="card" aria-labelledby="email-title">
          <div class="mb-4 flex items-center gap-3">
            <span class="flex h-10 w-10 items-center justify-center rounded-2xl bg-primary-soft text-primary"><app-icon name="mail" [size]="20" /></span>
            <div>
              <h2 id="email-title" class="card-title">Adresse e-mail</h2>
              <p class="page-intro">C’est avec elle que vous vous connectez.</p>
            </div>
          </div>
          <form [formGroup]="emailForm" (ngSubmit)="saveEmail()" class="space-y-4">
            <div>
              <label class="field-label" for="e-email">Adresse e-mail <span class="req" aria-hidden="true">*</span></label>
              <input id="e-email" type="email" formControlName="email" autocomplete="email" class="field-input" aria-required="true" />
              <app-field-error [control]="emailForm.controls.email" [show]="emailSubmitted()"
                [messages]="{ required: 'L’adresse e-mail est obligatoire.', email: 'Adresse e-mail invalide.' }" />
            </div>
            <div>
              <label class="field-label" for="e-password">Mot de passe actuel (pour confirmer) <span class="req" aria-hidden="true">*</span></label>
              <input id="e-password" type="password" formControlName="password" autocomplete="current-password" class="field-input" aria-required="true" />
              <app-field-error [control]="emailForm.controls.password" [show]="emailSubmitted()" [messages]="{ required: 'Saisissez votre mot de passe actuel.' }" />
            </div>
            @if (emailError()) { <p class="alert-error" role="alert">{{ emailError() }}</p> }
            <div class="flex justify-end">
              <button type="submit" [disabled]="emailSaving()" class="btn btn-fill">{{ emailSaving() ? 'Enregistrement…' : 'Changer l’e-mail' }}</button>
            </div>
          </form>
        </section>

        <!-- Mot de passe -->
        <section class="card" aria-labelledby="pw-title">
          <div class="mb-4 flex items-center gap-3">
            <span class="flex h-10 w-10 items-center justify-center rounded-2xl bg-primary-soft text-primary"><app-icon name="lock" [size]="20" /></span>
            <div>
              <h2 id="pw-title" class="card-title">Mot de passe</h2>
              <p class="page-intro">Au moins 6 caractères.</p>
            </div>
          </div>
          <form [formGroup]="passwordForm" (ngSubmit)="savePassword()" class="space-y-4">
            <div>
              <label class="field-label" for="pw-current">Mot de passe actuel <span class="req" aria-hidden="true">*</span></label>
              <input id="pw-current" [type]="showPasswords() ? 'text' : 'password'" formControlName="current" autocomplete="current-password" class="field-input" aria-required="true" />
              <app-field-error [control]="passwordForm.controls.current" [show]="passwordSubmitted()" [messages]="{ required: 'Saisissez votre mot de passe actuel.' }" />
            </div>
            <div>
              <label class="field-label" for="pw-new">Nouveau mot de passe <span class="req" aria-hidden="true">*</span></label>
              <input id="pw-new" [type]="showPasswords() ? 'text' : 'password'" formControlName="newPassword" autocomplete="new-password" class="field-input" aria-required="true" />
              <app-field-error [control]="passwordForm.controls.newPassword" [show]="passwordSubmitted()"
                [messages]="{ required: 'Choisissez un nouveau mot de passe.', minlength: 'Au moins 6 caractères.', maxlength: 'Trop long (72 caractères maximum).' }" />
            </div>
            <div>
              <label class="field-label" for="pw-confirm">Confirmer le nouveau mot de passe <span class="req" aria-hidden="true">*</span></label>
              <input id="pw-confirm" [type]="showPasswords() ? 'text' : 'password'" formControlName="confirm" autocomplete="new-password" class="field-input" aria-required="true" />
              <app-field-error [control]="passwordForm.controls.confirm" [show]="passwordSubmitted()" [messages]="{ required: 'Confirmez le nouveau mot de passe.' }" />
              @if (passwordSubmitted() && passwordForm.errors?.['mismatch'] && passwordForm.controls.confirm.value) {
                <p class="field-error" role="alert">Les deux mots de passe ne sont pas identiques.</p>
              }
            </div>
            <label class="flex min-h-11 items-center gap-2 text-sm font-semibold text-navy">
              <input type="checkbox" class="accent-primary" [checked]="showPasswords()" (change)="showPasswords.set(!showPasswords())" /> Afficher les mots de passe
            </label>
            @if (passwordError()) { <p class="alert-error" role="alert">{{ passwordError() }}</p> }
            <div class="flex justify-end">
              <button type="submit" [disabled]="passwordSaving()" class="btn btn-fill">{{ passwordSaving() ? 'Enregistrement…' : 'Changer le mot de passe' }}</button>
            </div>
          </form>
        </section>
      }
    </div>
  `,
})
export class Parametres {
  private readonly fb = inject(FormBuilder);
  private readonly toast = inject(ToastService);
  protected readonly api = inject(ProfileService);

  protected readonly displayName = computed(() => {
    const p = this.api.profile();
    return p?.name?.trim() || p?.email.split('@')[0] || 'Mon compte';
  });
  protected readonly memberSince = computed(() => {
    const raw = this.api.profile()?.created_at;
    const date = raw ? new Date(raw) : null;
    return date && !isNaN(date.getTime())
      ? date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Africa/Tunis' })
      : '';
  });

  protected readonly photoBusy = signal(false);
  protected readonly showPasswords = signal(false);

  // --- Profil ---
  protected readonly profileForm = this.fb.nonNullable.group({
    name: ['', Validators.maxLength(60)],
    phone: ['', [Validators.maxLength(25), phoneValid]],
  });
  protected readonly profileSubmitted = signal(false);
  protected readonly profileSaving = signal(false);
  protected readonly profileError = signal('');

  // --- Poupée ---
  protected readonly dollForm = this.fb.nonNullable.group({
    name: ['', Validators.maxLength(30)],
  });
  protected readonly dollSubmitted = signal(false);
  protected readonly dollSaving = signal(false);
  protected readonly dollError = signal('');

  // --- E-mail ---
  protected readonly emailForm = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required],
  });
  protected readonly emailSubmitted = signal(false);
  protected readonly emailSaving = signal(false);
  protected readonly emailError = signal('');

  // --- Mot de passe ---
  protected readonly passwordForm = this.fb.nonNullable.group(
    {
      current: ['', Validators.required],
      newPassword: ['', [Validators.required, Validators.minLength(6), Validators.maxLength(72)]],
      confirm: ['', Validators.required],
    },
    { validators: newPasswordsMatch },
  );
  protected readonly passwordSubmitted = signal(false);
  protected readonly passwordSaving = signal(false);
  protected readonly passwordError = signal('');

  constructor() {
    this.api.load();
    // Les champs se remplissent dès que le profil est là (et suivent le profil après chaque enregistrement)
    effect(() => {
      const p = this.api.profile();
      if (!p) return;
      this.profileForm.reset({ name: p.name ?? '', phone: p.phone ?? '' });
      this.dollForm.reset({ name: p.doll_name ?? '' });
      this.emailForm.controls.email.setValue(p.email);
    });
  }

  protected saveProfile(): void {
    this.profileSubmitted.set(true);
    if (this.profileForm.invalid) {
      this.profileForm.markAllAsTouched();
      return;
    }
    const { name, phone } = this.profileForm.getRawValue();
    this.profileSaving.set(true);
    this.profileError.set('');
    this.api.updateProfile({ name: name.trim() || null, phone: phone.trim() || null })
      .pipe(finalize(() => this.profileSaving.set(false)))
      .subscribe({
        next: () => { this.profileSubmitted.set(false); this.toast.show('Profil enregistré.'); },
        error: err => this.profileError.set(errorMessage(err)),
      });
  }

  /** Un nom vide revient à « Smart Doll ». */
  protected saveDollName(): void {
    this.dollSubmitted.set(true);
    if (this.dollForm.invalid) {
      this.dollForm.markAllAsTouched();
      return;
    }
    const name = this.dollForm.getRawValue().name.trim();
    this.sendDollName(name || null, name ? `Votre poupée s’appelle ${name} !` : 'Nom retiré : la poupée s’appelle « Smart Doll ».');
  }

  protected removeDollName(): void {
    this.sendDollName(null, 'Nom retiré : la poupée s’appelle « Smart Doll ».');
  }

  private sendDollName(name: string | null, successText: string): void {
    this.dollSaving.set(true);
    this.dollError.set('');
    this.api.setDollName(name)
      .pipe(finalize(() => this.dollSaving.set(false)))
      .subscribe({
        next: () => { this.dollSubmitted.set(false); this.toast.show(successText); },
        error: err => this.dollError.set(errorMessage(err)),
      });
  }

  protected saveEmail(): void {
    this.emailSubmitted.set(true);
    if (this.emailForm.invalid) {
      this.emailForm.markAllAsTouched();
      return;
    }
    const { email, password } = this.emailForm.getRawValue();
    this.emailSaving.set(true);
    this.emailError.set('');
    this.api.changeEmail(email.trim(), password)
      .pipe(finalize(() => this.emailSaving.set(false)))
      .subscribe({
        next: () => {
          this.emailSubmitted.set(false);
          this.emailForm.controls.password.reset('');
          this.toast.show('Adresse e-mail modifiée.');
        },
        error: err => this.emailError.set(errorMessage(err, {
          400: 'Le mot de passe actuel est incorrect.',
          409: 'Cette adresse e-mail est déjà utilisée.',
        })),
      });
  }

  protected savePassword(): void {
    this.passwordSubmitted.set(true);
    if (this.passwordForm.invalid) {
      this.passwordForm.markAllAsTouched();
      return;
    }
    const { current, newPassword } = this.passwordForm.getRawValue();
    this.passwordSaving.set(true);
    this.passwordError.set('');
    this.api.changePassword(current, newPassword)
      .pipe(finalize(() => this.passwordSaving.set(false)))
      .subscribe({
        next: () => {
          this.passwordSubmitted.set(false);
          this.passwordForm.reset({ current: '', newPassword: '', confirm: '' });
          this.toast.show('Mot de passe modifié.');
        },
        error: err => this.passwordError.set(errorMessage(err, { 400: 'Le mot de passe actuel est incorrect.' })),
      });
  }

  protected async pickPhoto(input: HTMLInputElement): Promise<void> {
    const file = input.files?.[0];
    input.value = '';   // permet de rechoisir le même fichier
    if (!file) return;
    this.photoBusy.set(true);
    try {
      const url = await shrinkToSquareJpeg(file);
      this.api.setAvatar(url).pipe(finalize(() => this.photoBusy.set(false))).subscribe({
        next: () => this.toast.show('Photo mise à jour.'),
        error: err => this.toast.show(errorMessage(err), 'error'),
      });
    } catch (e) {
      this.photoBusy.set(false);
      this.toast.show(e instanceof Error ? e.message : 'Impossible de lire cette image.', 'error');
    }
  }

  protected removePhoto(): void {
    this.photoBusy.set(true);
    this.api.setAvatar(null).pipe(finalize(() => this.photoBusy.set(false))).subscribe({
      next: () => this.toast.show('Photo retirée.'),
      error: err => this.toast.show(errorMessage(err), 'error'),
    });
  }
}
