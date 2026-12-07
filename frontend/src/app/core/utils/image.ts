export const MAX_IMAGE_BYTES = 15 * 1024 * 1024;

/**
 * Carré de `size` px recadré au centre, en JPEG (quelques dizaines de Ko au lieu de plusieurs Mo).
 * Rejette avec un message lisible si le fichier ne convient pas. Partagé par les photos des enfants et l'avatar du parent.
 */
export async function shrinkToSquareJpeg(file: File, size = 256, quality = 0.85): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error('Choisissez un fichier image (JPEG, PNG…).');
  if (file.size > MAX_IMAGE_BYTES) throw new Error('Cette image est trop lourde (15 Mo maximum).');
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error('Impossible de lire cette image.');
  }
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Impossible de traiter cette image.');
  ctx.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, size, size);
  bitmap.close();
  return canvas.toDataURL('image/jpeg', quality);
}
