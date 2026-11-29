import { Component, input, output } from '@angular/core';
import { Icon } from '../../ui/icon/icon';
import { ChildSelector } from '../child-selector/child-selector';

/** En-tête commun : bouton menu (mobile), titre de la page et enfant choisi. */
@Component({
  selector: 'app-header',
  imports: [Icon, ChildSelector],
  templateUrl: './header.html',
})
export class Header {
  readonly title = input('');                  // titre reçu du layout
  readonly menuToggle = output<void>();        // clic sur le hamburger
}
