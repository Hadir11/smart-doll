import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth-guard';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () => import('./features/landing/landing').then(m => m.Landing),
  },
  {
    path: 'login',
    loadComponent: () => import('./features/auth/login/login').then(m => m.Login),
  },
  {
    path: 'register',
    loadComponent: () => import('./features/auth/register/register').then(m => m.Register),
  },
  {
    // Toutes les pages privées sont protégées par le guard
    path: 'app',
    canActivate: [authGuard],
    loadComponent: () => import('./layout/main-layout/main-layout').then(m => m.MainLayout),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      { path: 'dashboard', title: 'Tableau de bord', data: { title: 'Tableau de bord' }, loadComponent: () => import('./features/dashboard/dashboard').then(m => m.Dashboard) },
      { path: 'enfants', title: 'Enfants', data: { title: 'Enfants' }, loadComponent: () => import('./features/enfants/enfants').then(m => m.Enfants) },
      { path: 'lecons', title: 'Leçons', data: { title: 'Leçons', perChild: true }, loadComponent: () => import('./features/lecons/lecons').then(m => m.Lecons) },
      { path: 'historique', title: 'Historique', data: { title: 'Historique', perChild: true }, loadComponent: () => import('./features/historique/historique').then(m => m.Historique) },
      { path: 'historique/:id', title: 'Détail de la session', data: { title: 'Détail de la session' }, loadComponent: () => import('./features/historique/historique-detail').then(m => m.HistoriqueDetail) },
      { path: 'progression', title: 'Progression', data: { title: 'Progression', perChild: true }, loadComponent: () => import('./features/progression/progression').then(m => m.Progression) },
      { path: 'parametres', title: 'Paramètres', data: { title: 'Paramètres' }, loadComponent: () => import('./features/parametres/parametres').then(m => m.Parametres) },
      { path: '**', redirectTo: 'dashboard' },
    ],
  },
  { path: '**', redirectTo: '' },
];
