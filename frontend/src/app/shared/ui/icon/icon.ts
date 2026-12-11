import { Component, computed, input } from '@angular/core';

export type IconName =
  | 'home' | 'child' | 'chart' | 'book' | 'clock' | 'logout'
  | 'menu' | 'close' | 'play' | 'stop' | 'check' | 'x' | 'plus' | 'edit'
  | 'alert' | 'trophy'
  | 'star' | 'chevron-down' | 'chevron-left' | 'chevron-right' | 'camera' | 'search' | 'settings' | 'lock' | 'mail' | 'phone' | 'trash';

// Chaque icône = une ou plusieurs lignes SVG ("path") dans une grille 24x24.
// Toutes sont dessinées avec le même trait (stroke), d'où un rendu homogène.
const PATHS: Record<IconName, string[]> = {
  home: ['M3 11l9-8 9 8', 'M5 10v10h14V10', 'M10 20v-6h4v6'],
  child: ['M12 12a4 4 0 100-8 4 4 0 000 8z', 'M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7'],
  chart: ['M4 20V4', 'M4 20h16', 'M8 16v-4', 'M12 16V8', 'M16 16v-6'],
  book: ['M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2V5z', 'M4 19a2 2 0 012-2h13'],
  clock: ['M12 21a9 9 0 100-18 9 9 0 000 18z', 'M12 7v5l3 2'],
  logout: ['M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4', 'M16 17l5-5-5-5', 'M21 12H9'],
  menu: ['M4 6h16', 'M4 12h16', 'M4 18h16'],
  close: ['M6 6l12 12', 'M18 6L6 18'],
  play: ['M7 4l13 8-13 8V4z'],
  stop: ['M6 6h12v12H6z'],
  check: ['M5 12.5l4.5 4.5L19 7.5'],
  x: ['M6 6l12 12', 'M18 6L6 18'],
  plus: ['M12 5v14', 'M5 12h14'],
  edit: ['M4 20h4L19 9l-4-4L4 16v4z', 'M13.5 6.5l4 4'],
  trash: [
  'M3 6h18',
  'M8 6V4h8v2',
  'M19 6l-1 14H6L5 6',
  'M10 11v5',
  'M14 11v5'
],
  alert: ['M12 3l10 18H2L12 3z', 'M12 10v5', 'M12 18v.5'],
  trophy: ['M8 4h8v6a4 4 0 01-8 0V4z', 'M8 6H4v1a4 4 0 004 4', 'M16 6h4v1a4 4 0 01-4 4', 'M12 14v4', 'M8 21h8'],
  star: ['M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9L12 3z'],
  'chevron-down': ['M6 9l6 6 6-6'],
  'chevron-left': ['M15 6l-6 6 6 6'],
  'chevron-right': ['M9 6l6 6-6 6'],
  camera: ['M4 8h3l2-3h6l2 3h3v11H4V8z', 'M12 17a3.5 3.5 0 100-7 3.5 3.5 0 000 7z'],
  search: ['M11 18a7 7 0 100-14 7 7 0 000 14z', 'M20 20l-4.2-4.2'],
  settings: ['M4 7h9', 'M17 7h3', 'M4 17h3', 'M11 17h9', 'M15 5v4', 'M9 15v4'],
  lock: ['M5 11h14v10H5z', 'M8 11V7a4 4 0 018 0v4'],
  mail: ['M3 6h18v12H3z', 'M3 7l9 7 9-7'],
  phone: ['M6 3h4l2 5-2.5 1.5a11 11 0 005 5L16 12l5 2v4a2 2 0 01-2 2A16 16 0 013 5a2 2 0 013-2z'],
};

/**
 * Icône SVG réutilisable : <app-icon name="home" [size]="20" />
 * - Elle utilise `currentColor` : la couleur vient du texte du parent (classe text-...).
 * - `aria-hidden` : une icône décorative n'est pas lue par les lecteurs d'écran
 *   (le bouton qui la contient porte son propre aria-label).
 */
@Component({
  selector: 'app-icon',
  template: `
    <svg [attr.width]="size()" [attr.height]="size()" viewBox="0 0 24 24" fill="none"
         stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"
         aria-hidden="true" focusable="false">
      @for (d of paths(); track d) {
        <path [attr.d]="d" />
      }
    </svg>
  `,
  styles: ':host { display: inline-flex; line-height: 0; }',
})
export class Icon {
  readonly name = input.required<IconName>();
  readonly size = input(20);
  protected readonly paths = computed(() => PATHS[this.name()]);
}
