import { Component, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter, map, startWith } from 'rxjs';
import { ProfileService } from '../../core/services/profile.service';
import { SelectedChildService } from '../../core/services/selected-child.service';
import { Sidebar } from '../../shared/components/sidebar/sidebar';
import { Header } from '../../shared/components/header/header';
import { ToastHost } from '../../shared/ui/toast/toast-host';

/** Squelette de toutes les pages de /app : sidebar + en-tête + zone de contenu. */
@Component({
  selector: 'app-main-layout',
  imports: [RouterOutlet, Sidebar, Header, ToastHost],
  templateUrl: './main-layout.html',
})
export class MainLayout {
  private readonly router = inject(Router);
  private readonly selected = inject(SelectedChildService);

  protected readonly menuOpen = signal(false);

  constructor() {
    this.selected.load();   // enfants du parent connecté, partagés par toutes les pages
    inject(ProfileService).load();   // son profil (avatar de l'en-tête, page Paramètres)
  }

  // Titre = data.title de la route enfant active (défini dans app.routes.ts).
  // On l'actualise à chaque fin de navigation.
  protected readonly title = toSignal(
    this.router.events.pipe(
      filter(e => e instanceof NavigationEnd),
      startWith(null),
      map(() => (this.pageData()['title'] as string | undefined) ?? ''),
    ),
    { initialValue: '' },
  );

  /** Pages qui montrent UN enfant (data.perChild dans app.routes.ts) : seules à afficher le sélecteur d'enfant. */
  protected readonly perChild = toSignal(
    this.router.events.pipe(
      filter(e => e instanceof NavigationEnd),
      startWith(null),
      map(() => this.pageData()['perChild'] === true),
    ),
    { initialValue: false },
  );

  private pageData(): Record<string, unknown> {
    // On descend dans l'arbre d'état du Router (toujours complet), jusqu'à la page affichée.
    // Attention : `ActivatedRoute.snapshot` peut être vide pendant la construction du layout.
    let r = this.router.routerState.snapshot.root;
    while (r.firstChild) r = r.firstChild;
    return r.data;
  }
}
