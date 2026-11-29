import { RenderMode, ServerRoute } from '@angular/ssr';

export const serverRoutes: ServerRoute[] = [
  // Les pages privées (/app/...) dépendent de la connexion : elles sont rendues dans le navigateur
  // (et la route avec :id n'est pas pré-rendable).
  { path: 'app/**', renderMode: RenderMode.Client },
  { path: '**', renderMode: RenderMode.Prerender },
];
