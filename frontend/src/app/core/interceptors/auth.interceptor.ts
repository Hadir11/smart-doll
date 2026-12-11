import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthService } from '../services/auth.service';

/**
 * Ajoute « Authorization: Bearer <jeton> » à chaque requête vers l'API (sauf login et register).
 * Si le serveur répond 401 (ou 403 « Not authenticated ») hors /auth/, on se déconnecte et on revient sur /login.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const router = inject(Router);

  const isApi = req.url.startsWith(environment.apiUrl);
  const isAuthRoute = req.url.includes('/auth/');
  const token = auth.token();

  const request = isApi && !isAuthRoute && token
    ? req.clone(
      { setHeaders: 
        { Authorization: `Bearer ${token}` } })
    : req;

  return next(request).pipe(
    catchError((err: unknown) => {
      if (err instanceof HttpErrorResponse && isApi && !isAuthRoute && (err.status === 401 || err.status === 403)) {
        auth.logout();
        router.navigate(['/login']);
      }
      return throwError(() => err);
    }),
  );
};
