import { Component, input, output } from '@angular/core';
import { Icon } from '../../ui/icon/icon';
import { ChildSelector } from '../child-selector/child-selector';

/** En-tête commun : bouton menu (mobile), titre de la page et, sur les pages « par enfant » seulement, l'enfant choisi. */
@Component({
  selector: 'app-header',
  imports: [Icon, ChildSelector],
  templateUrl: './header.html',
})
export class Header {
  readonly title = input('');                  // titre reçu du layout
  /** Le sélecteur d'enfant n'a de sens que sur les pages qui montrent UN enfant (pas sur le tableau de bord global). */
  readonly showChildSelector = input(false);
  readonly menuToggle = output<void>();        // clic sur le hamburger
}
