import { Injectable, PLATFORM_ID, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';

const STORAGE_KEY = 'smartdoll.child-photos';
const PHOTO_SIZE = 256;          // côté de la photo enregistrée (carré, recadrée au centre)
const MAX_FILE_BYTES = 15 * 1024 * 1024;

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
    if (!file.type.startsWith('image/')) throw new Error('Choisissez un fichier image (JPEG, PNG…).');
    if (file.size > MAX_FILE_BYTES) throw new Error('Cette image est trop lourde (15 Mo maximum).');
    const url = await this.shrink(file);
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

  /** Carré de 256 px recadré au centre, en JPEG : quelques dizaines de Ko au lieu de plusieurs Mo. */
  private async shrink(file: File): Promise<string> {
    let bitmap: ImageBitmap;
    try {
      bitmap = await createImageBitmap(file);
    } catch {
      throw new Error('Impossible de lire cette image.');
    }
    const side = Math.min(bitmap.width, bitmap.height);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = PHOTO_SIZE;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Impossible de traiter cette image.');
    ctx.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, PHOTO_SIZE, PHOTO_SIZE);
    bitmap.close();
    return canvas.toDataURL('image/jpeg', 0.85);
  }
}
