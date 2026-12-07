import { Component, computed, inject, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ProfileService } from '../../../core/services/profile.service';
import { Avatar } from '../../ui/avatar/avatar';
import { Icon } from '../../ui/icon/icon';
import { ChildSelector } from '../child-selector/child-selector';

/** En-tête commun : bouton menu (mobile), titre de la page et, sur les pages « par enfant » seulement, l'enfant choisi. */
@Component({
  selector: 'app-header',
  imports: [Avatar, ChildSelector, Icon, RouterLink],
  templateUrl: './header.html',
})
export class Header {
  protected readonly profile = inject(ProfileService).profile;
  protected readonly accountName = computed(() => {
    const p = this.profile();
    return p ? p.name?.trim() || p.email.split('@')[0] : '';
  });

  readonly title = input('');                  // titre reçu du layout
  /** Le sélecteur d'enfant n'a de sens que sur les pages qui montrent UN enfant (pas sur le tableau de bord global). */
  readonly showChildSelector = input(false);
  readonly menuToggle = output<void>();        // clic sur le hamburger
}
