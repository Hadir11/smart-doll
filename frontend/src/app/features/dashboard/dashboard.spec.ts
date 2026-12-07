import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { environment } from '../../../environments/environment';
import { AuthService } from '../../core/services/auth.service';
import { SelectedChildService } from '../../core/services/selected-child.service';
import { Dashboard } from './dashboard';

describe('Dashboard : nouveau compte sans enfant ni leçon', () => {
  let ctrl: HttpTestingController;

  afterEach(() => ctrl.verify());

  it('s’affiche normalement, avec des blocs vides (pas d’écran « Commencez par ajouter un enfant » seul)', () => {
    sessionStorage.clear();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    ctrl = TestBed.inject(HttpTestingController);
    TestBed.inject(AuthService).login('a@b.c', 'pw').subscribe();
    ctrl.expectOne(`${environment.apiUrl}/auth/login`).flush({ token: 'tok' });

    const selected = TestBed.inject(SelectedChildService);
    selected.load();
    ctrl.expectOne(`${environment.apiUrl}/children`).flush([]);

    const fixture = TestBed.createComponent(Dashboard);
    fixture.detectChanges();
    ctrl.expectOne(`${environment.apiUrl}/topics`).flush([]);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const text = el.textContent ?? '';

    expect(text).not.toContain('Commencez par ajouter un enfant');
    expect(text).toContain('Ma poupée');
    expect(text).toContain('Démarrer une leçon');
    expect(text).toContain('Aucun enfant enregistré');
    expect(text).toContain('Les progrès de vos enfants');
    expect(text).not.toContain('undefined');
    expect(el.querySelectorAll('app-stat-card').length).toBe(4);
    expect(text).toContain('Mes enfants');
    expect(text).toContain('Aucun enfant pour le moment');
    expect(text).toContain('Sessions par semaine');
    expect(text).toContain('Activité récente');
    expect(text).toContain('Aucune leçon pour le moment');
    expect(text).not.toContain('Chargement');
  });
});
