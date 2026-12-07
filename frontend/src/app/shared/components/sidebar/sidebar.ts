import { Component, HostListener, computed, inject, input, output } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { ProfileService } from '../../../core/services/profile.service';
import { SelectedChildService } from '../../../core/services/selected-child.service';
import { BearLogo } from '../../ui/bear-logo/bear-logo';
import { Icon, IconName } from '../../ui/icon/icon';

interface NavLink {
  label: string;
  path: string;
  icon: IconName;
}

/**
 * Menu latéral. Fixe à gauche sur grand écran ; sous 768 px il devient un tiroir
 * qui glisse depuis la gauche (ouvert/fermé via l'input `open`, piloté par le layout).
 */
@Component({
  selector: 'app-sidebar',
  imports: [RouterLink, RouterLinkActive, Icon, BearLogo],
  templateUrl: './sidebar.html',
})
export class Sidebar {
  private readonly auth = inject(AuthService);
  private readonly selected = inject(SelectedChildService);
  private readonly profile = inject(ProfileService);

  /** Nom choisi pour la poupée, sinon « Smart Doll » (comportement d'origine). */
  protected readonly brandName = computed(() => this.profile.dollName() ?? ProfileService.DEFAULT_DOLL_NAME);
  private readonly router = inject(Router);

  readonly open = input(false);        // tiroir ouvert (mobile uniquement)
  readonly closed = output<void>();    // demande de fermeture envoyée au layout

  protected readonly links: NavLink[] = [
    { label: 'Tableau de bord', path: '/app/dashboard', icon: 'home' },
    { label: 'Enfants', path: '/app/enfants', icon: 'child' },
    { label: 'Leçons', path: '/app/lecons', icon: 'book' },
    { label: 'Historique', path: '/app/historique', icon: 'clock' },
    { label: 'Progression', path: '/app/progression', icon: 'chart' },
    { label: 'Paramètres', path: '/app/parametres', icon: 'settings' },
  ];

  // Échap ferme le tiroir (accessibilité clavier)
  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.open()) this.closed.emit();
  }

  protected logout(): void {
    this.auth.logout();
    this.selected.clear();
    this.profile.clear();
    this.router.navigate(['/login']);
  }
}
