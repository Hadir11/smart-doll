import { Injectable, PLATFORM_ID, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { shrinkToSquareJpeg } from '../utils/image';

const STORAGE_KEY = 'smartdoll.child-photos';
const PHOTO_SIZE = 256;          // côté de la photo enregistrée (carré, recadrée au centre)

/**
 * Photos des enfants, choisies depuis l'appareil du parent.
 * Le backend n'a pas de champ photo : elles sont réduites (256 px, JPEG) puis gardées dans le navigateur,
 * par identifiant d'enfant. Tout passe par ce service : brancher plus tard une route serveur ne touchera que lui.
 */
@Injectable({ providedIn: 'root' })
export class ChildPhotoService {
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly photos = signal<Record<number, string>>(this.read());

  /** URL de données de la photo de l'enfant, ou null (lue dans un signal : les composants se mettent à jour seuls). */
  photo(childId: number): string | null {
    return this.photos()[childId] ?? null;
  }

  /** Réduit l'image choisie puis l'enregistre. Rejette avec un message lisible si le fichier ne convient pas. */
  async set(childId: number, file: File): Promise<void> {
    const url = await shrinkToSquareJpeg(file, PHOTO_SIZE);
    this.save({ ...this.photos(), [childId]: url });
  }

  remove(childId: number): void {
    const { [childId]: _removed, ...rest } = this.photos();
    this.save(rest);
  }

  private save(next: Record<number, string>): void {
    if (this.browser) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        throw new Error('Impossible d’enregistrer la photo (espace de stockage du navigateur plein ou bloqué).');
      }
    }
    this.photos.set(next);
  }

  private read(): Record<number, string> {
    if (!this.browser) return {};
    try {
      const data: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}');
      return data && typeof data === 'object' ? (data as Record<number, string>) : {};
    } catch {
      return {};
    }
  }
}
