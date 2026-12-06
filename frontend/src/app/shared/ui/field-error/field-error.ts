import { Component, input } from '@angular/core';
import { AbstractControl } from '@angular/forms';

/**
 * Message rouge sous un champ obligatoire :
 *   <app-field-error [control]="form.controls.email" [show]="submitted()" [messages]="{ required: 'Email obligatoire.' }" />
 * Il n'apparaît qu'après un clic sur le bouton d'envoi (`show`) et disparaît dès que le champ est corrigé.
 * `messages` associe un nom d'erreur Angular (required, email, minlength…) à son texte ; la première erreur connue gagne.
 * Volontairement sans OnPush : la validité du contrôle change sans que ses entrées changent.
 */
@Component({
  selector: 'app-field-error',
  template: `
    @if (show() && message(); as text) {
      <p class="field-error" role="alert">{{ text }}</p>
    }
  `,
})
export class FieldError {
  readonly control = input.required<AbstractControl>();
  readonly show = input(false);
  readonly messages = input<Record<string, string>>({});

  protected message(): string {
    const errors = this.control().errors;
    if (!errors) return '';
    const key = Object.keys(errors).find(k => this.messages()[k]);
    return key ? this.messages()[key] : '';
  }
}
