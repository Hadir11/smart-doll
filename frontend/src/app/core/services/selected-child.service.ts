import { Injectable, computed, inject, signal } from '@angular/core';
import { Child } from '../models/api.models';
import { errorMessage } from '../utils/api-error';
import { ChildrenService } from './children.service';

/**
 * Liste des enfants du parent + enfant choisi dans l'en-tête, partagés par toutes les pages.
 * On ne garde que l'identifiant choisi ; l'objet complet est recalculé (computed) depuis la liste.
 */
@Injectable({ providedIn: 'root' })
export class SelectedChildService {
  private readonly api = inject(ChildrenService);
  private readonly selectedId = signal<number | null>(null);

  readonly children = signal<Child[]>([]);
  readonly loading = signal(false);
  readonly loaded = signal(false);
  readonly error = signal('');

  /** Enfant choisi, ou le premier de la liste par défaut, ou null s'il n'y a aucun enfant. */
  readonly selectedChild = computed<Child | null>(() => {
    const list = this.children();
    return list.find(c => c.id === this.selectedId()) ?? list[0] ?? null;
  });

  /** (Re)charge la liste depuis GET /children. */
  load(): void {
    this.loading.set(true);
    this.error.set('');
    this.api.list().subscribe({
      next: list => {
        this.children.set(list);
        this.loaded.set(true);
        this.loading.set(false);
      },
      error: err => {
        this.error.set(errorMessage(err));
        this.loading.set(false);
      },
    });
  }

  select(id: number): void {
    this.selectedId.set(id);
  }

  /** Met à jour la liste locale après un ajout ou une modification réussis. */
  upsert(child: Child): void {
    this.children.update(list =>
      list.some(c => c.id === child.id) ? list.map(c => (c.id === child.id ? child : c)) : [...list, child]);
  }

  /** À appeler à la déconnexion : on oublie les données du parent précédent. */
  clear(): void {
    this.children.set([]);
    this.selectedId.set(null);
    this.loaded.set(false);
    this.error.set('');
  }
}
