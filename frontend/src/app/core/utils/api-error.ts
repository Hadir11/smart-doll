import { HttpErrorResponse } from '@angular/common/http';

/** Messages personnalisés par code HTTP (pour une action précise). */
export type ErrorOverrides = Partial<Record<number, string>>;

/** Extrait un texte lisible du champ « detail » (texte, ou liste d'erreurs 422). */
function detailOf(err: HttpErrorResponse): string {
  const detail = err.error?.detail;
  if (typeof detail === 'string') return detail;
  if (Array.isArray(detail)) {
    return detail.map((d: { msg?: string }) => d.msg).filter(Boolean).join(' ; ');
  }
  return '';
}

/**
 * Transforme une erreur HTTP en message français, au même endroit pour toute l'application.
 * Les messages du backend sont parfois en anglais : on se base sur le CODE HTTP.
 */
export function errorMessage(err: unknown, overrides: ErrorOverrides = {}): string {
  if (!(err instanceof HttpErrorResponse)) return 'Une erreur inattendue est survenue.';
  const custom = overrides[err.status];
  if (custom) return custom;
  switch (err.status) {
    case 0:
      return 'Impossible de joindre le serveur. Vérifiez qu’il est démarré.';
    case 401:
    case 403:
      return 'Votre session a expiré. Veuillez vous reconnecter.';
    case 404:
      return 'Élément introuvable.';
    case 409:
      return detailOf(err) || 'Cette action est impossible dans l’état actuel.';
    case 422: {
      const d = detailOf(err);
      return d ? `Données invalides : ${d}` : 'Données invalides.';
    }
    case 503:
      return 'Serveur indisponible.';
    default:
      return 'Une erreur inattendue est survenue.';
  }
}
